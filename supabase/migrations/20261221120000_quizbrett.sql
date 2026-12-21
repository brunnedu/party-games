-- "Quizbrett": a quiz board for two teams. Questions come from a game config
-- (JSON) that the host imports in the lobby; the app has none of its own.
--
-- Every device picks a role: screen (the TV), gamemaster (optional), or the
-- phone of team A or B. The screen and the gamemaster run the game; team phones
-- write the answers, which stay secret until the gamemaster uncovers them.
-- Solutions and notes only reach the clients through quizbrett_snapshot.

insert into public.game_types (id, min_players, max_players)
values ('quizbrett', 3, 12);

-- Chosen in the lobby; kept for a rematch.
create table public.quizbrett_settings (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  -- The validated config, with every question's time filled in. Secret.
  config  jsonb,
  name_a  text not null default 'Team A',
  name_b  text not null default 'Team B',
  -- The team that picks first; null means by chance.
  starter smallint check (starter in (0, 1))
);

-- What each device does. Lives on after a game, so a rematch keeps the roles.
create table public.quizbrett_players (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  role    text not null check (role in ('screen', 'gm', 'a', 'b')),
  primary key (room_id, user_id)
);

-- Secret in parts: only read through quizbrett_snapshot, never directly.
create table public.quizbrett_games (
  room_id        uuid primary key references public.rooms (id) on delete cascade,
  config         jsonb not null,
  phase          text not null check (phase in (
                   'board', 'question', 'uncovered', 'solution', 'over')),
  -- Counts every new screen, against stale and double taps.
  step           int not null default 0,
  names          text[] not null,
  scores         int[] not null default '{0,0}',
  -- The team that picks the next field (and, during a question, picked it).
  turn           smallint not null check (turn in (0, 1)),
  -- Finished fields as "category-row".
  played         jsonb not null default '[]',
  cur_c          int,
  cur_r          int,
  -- The timer: ms is what was left when it last stopped or was changed, and
  -- while it runs the time since timer_at is gone from it.
  timer_ms       int not null default 0,
  timer_running  boolean not null default false,
  timer_at       timestamptz,
  -- What each team wrote, by team number. Secret until uncovered.
  answers        jsonb not null default '{}',
  -- Everything that changed the points, for undo.
  history        jsonb not null default '[]'
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- Whether a config has the shape the game relies on. The app checks much more
-- closely and names the faulty field; this keeps the database safe.
create function private.quizbrett_valid(c jsonb) returns boolean
language plpgsql immutable set search_path = '' as $$
declare
  v_rows int;
  v_cat  jsonb;
  v_q    jsonb;
begin
  if jsonb_typeof(c) is distinct from 'object' or octet_length(c::text) > 150000
     or jsonb_typeof(c -> 'points') is distinct from 'array'
     or jsonb_typeof(c -> 'categories') is distinct from 'array' then
    return false;
  end if;
  v_rows := jsonb_array_length(c -> 'points');
  if v_rows not between 1 and 10
     or jsonb_array_length(c -> 'categories') not between 2 and 8 then
    return false;
  end if;
  if exists (select 1 from jsonb_array_elements(c -> 'points') p
             where jsonb_typeof(p) is distinct from 'number'
                or (p #>> '{}')::numeric <= 0) then
    return false;
  end if;
  for v_cat in select * from jsonb_array_elements(c -> 'categories') loop
    if jsonb_typeof(v_cat) is distinct from 'object'
       or jsonb_typeof(v_cat -> 'name') is distinct from 'string'
       or jsonb_typeof(v_cat -> 'questions') is distinct from 'array'
       or jsonb_array_length(v_cat -> 'questions') <> v_rows then
      return false;
    end if;
    for v_q in select * from jsonb_array_elements(v_cat -> 'questions') loop
      if jsonb_typeof(v_q) is distinct from 'object'
         or jsonb_typeof(v_q -> 'question') is distinct from 'string'
         or coalesce(v_q ->> 'type', '') not in ('text', 'estimate', 'challenge')
         or jsonb_typeof(v_q -> 'seconds') is distinct from 'number'
         or (v_q ->> 'type' = 'estimate' and (
               jsonb_typeof(v_q -> 'answer') is distinct from 'number'
               or jsonb_typeof(v_q -> 'tolerance') is distinct from 'number'))
         or (v_q ->> 'type' <> 'estimate'
             and jsonb_typeof(v_q -> 'answer') is distinct from 'string') then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end $$;

create function private.quizbrett_role(p_room_id uuid) returns text
language sql stable set search_path = '' as $$
  select role from public.quizbrett_players
  where room_id = p_room_id and user_id = auth.uid()
$$;

-- The team number of a team phone's role.
create function private.quizbrett_team(p_role text) returns int
language sql immutable set search_path = '' as $$
  select case p_role when 'a' then 0 when 'b' then 1 end
$$;

-- Common checks for every in-game action. p_step guards against stale or
-- double taps. With p_controller, only the screen and the gamemaster may act.
create function private.quizbrett_action(
  p_room_id uuid, p_step int, p_phases text[], p_controller boolean)
returns public.quizbrett_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.quizbrett_games;
begin
  select * into v_game from public.quizbrett_games where room_id = p_room_id;
  if not found or p_step is distinct from v_game.step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  if p_controller
     and coalesce(private.quizbrett_role(p_room_id), '') <> all (array['screen', 'gm']) then
    raise exception 'wrong_role';
  end if;
  return v_game;
end $$;

-- The question that is open, as stored in the config.
create function private.quizbrett_question(g public.quizbrett_games) returns jsonb
language sql immutable set search_path = '' as $$
  select g.config -> 'categories' -> g.cur_c -> 'questions' -> g.cur_r
$$;

-- All fields played: the game is over. Otherwise back to the board.
create function private.quizbrett_settle(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  g     public.quizbrett_games;
  v_all boolean;
begin
  select * into g from public.quizbrett_games where room_id = p_room_id;
  v_all := jsonb_array_length(g.played)
           >= jsonb_array_length(g.config -> 'points')
              * jsonb_array_length(g.config -> 'categories');
  update public.quizbrett_games
  set phase = case when v_all then 'over' else 'board' end,
      cur_c = null, cur_r = null, answers = '{}',
      timer_ms = 0, timer_running = false, timer_at = null,
      step = step + 1
  where room_id = p_room_id;
  update public.rooms
  set status = case when v_all then 'finished' else 'playing' end
  where id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Lobby
-- ---------------------------------------------------------------------------

create function public.quizbrett_set_config(p_room_id uuid, p_config jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'quizbrett' then
    raise exception 'wrong_phase';
  end if;
  if not private.quizbrett_valid(p_config) then
    raise exception 'quizbrett_invalid_config';
  end if;
  insert into public.quizbrett_settings (room_id, config)
  values (p_room_id, p_config)
  on conflict (room_id) do update set config = excluded.config;
  perform private.touch(p_room_id);
end $$;

create function public.quizbrett_set_starter(p_room_id uuid, p_starter int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  if v_room.status <> 'lobby' or v_room.game_type <> 'quizbrett'
     or p_starter not in (0, 1)
     or coalesce(private.quizbrett_role(p_room_id), '') <> all (array['screen', 'gm'])
        and v_room.host_id <> auth.uid() then
    raise exception 'wrong_role';
  end if;
  insert into public.quizbrett_settings (room_id, starter)
  values (p_room_id, p_starter)
  on conflict (room_id) do update set starter = excluded.starter;
  perform private.touch(p_room_id);
end $$;

-- Everyone picks the role of their own device; null clears it.
create function public.quizbrett_set_role(p_room_id uuid, p_role text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  if v_room.game_type <> 'quizbrett'
     or p_role is not null and p_role <> all (array['screen', 'gm', 'a', 'b']) then
    raise exception 'wrong_role';
  end if;
  if p_role is null then
    delete from public.quizbrett_players
    where room_id = p_room_id and user_id = auth.uid();
  else
    insert into public.quizbrett_players (room_id, user_id, role)
    values (p_room_id, auth.uid(), p_role)
    on conflict (room_id, user_id) do update set role = excluded.role;
  end if;
  perform private.touch(p_room_id);
end $$;

-- The phones of a team, the screen, the gamemaster and the host rename a team.
create function public.quizbrett_set_team_name(
  p_room_id uuid, p_team int, p_name text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_role text := private.quizbrett_role(p_room_id);
  v_name text := private.clean_name(p_name);
begin
  if v_room.game_type <> 'quizbrett' or p_team not in (0, 1)
     or not (v_room.host_id = auth.uid()
             or v_role in ('screen', 'gm')
             or private.quizbrett_team(v_role) = p_team) then
    raise exception 'wrong_role';
  end if;
  insert into public.quizbrett_settings (room_id)
  values (p_room_id)
  on conflict (room_id) do nothing;
  update public.quizbrett_settings
  set name_a = case when p_team = 0 then v_name else name_a end,
      name_b = case when p_team = 1 then v_name else name_b end
  where room_id = p_room_id;
  update public.quizbrett_games
  set names[p_team + 1] = v_name
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- What the lobby shows. The questions themselves are not included.
create function public.quizbrett_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.quizbrett_settings;
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  select * into s from public.quizbrett_settings where room_id = p_room_id;
  return jsonb_build_object(
    'config', case when s.config is null then null else jsonb_build_object(
      'title', s.config ->> 'title',
      'points', s.config -> 'points',
      'categories', (select jsonb_agg(c ->> 'name')
                     from jsonb_array_elements(s.config -> 'categories') c)) end,
    'names', jsonb_build_array(coalesce(s.name_a, 'Team A'), coalesce(s.name_b, 'Team B')),
    'starter', s.starter,
    'roles', (select coalesce(jsonb_agg(jsonb_build_object(
                 'user_id', q.user_id, 'role', q.role)), '[]'::jsonb)
              from public.quizbrett_players q
              where q.room_id = p_room_id));
end $$;

create function public.quizbrett_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  s      public.quizbrett_settings;
  v_step int;
begin
  perform private.require_host(p_room_id);
  if v_room.status not in ('lobby', 'finished')
     or v_room.game_type <> 'quizbrett' then
    raise exception 'wrong_phase';
  end if;
  select * into s from public.quizbrett_settings where room_id = p_room_id;
  if not found or s.config is null
     or not exists (select 1 from public.quizbrett_players
                    where room_id = p_room_id and role = 'a')
     or not exists (select 1 from public.quizbrett_players
                    where room_id = p_room_id and role = 'b')
     or not exists (select 1 from public.quizbrett_players
                    where room_id = p_room_id and role in ('screen', 'gm')) then
    raise exception 'quizbrett_not_ready';
  end if;

  -- The step keeps counting, so that a tap from the last game can't count.
  select coalesce(max(step), -1) + 1 into v_step
  from public.quizbrett_games where room_id = p_room_id;
  delete from public.quizbrett_games where room_id = p_room_id;
  insert into public.quizbrett_games (room_id, config, phase, step, names, turn)
  values (p_room_id, s.config, 'board', v_step, array[s.name_a, s.name_b],
          coalesce(s.starter, floor(random() * 2)::int));

  -- Phones may drop out and come back, or join late and pick a role.
  update public.rooms set status = 'playing', open_to_join = true
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- The game
-- ---------------------------------------------------------------------------

-- Choose a field: the team at turn, or the screen or gamemaster for them.
create function public.quizbrett_pick(
  p_room_id uuid, p_step int, p_c int, p_r int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g      public.quizbrett_games := private.quizbrett_action(
           p_room_id, p_step, array['board'], false);
  v_role text := private.quizbrett_role(p_room_id);
begin
  if coalesce(v_role, '') <> all (array['screen', 'gm'])
     and private.quizbrett_team(v_role) is distinct from g.turn then
    raise exception 'wrong_role';
  end if;
  if p_c not between 0 and jsonb_array_length(g.config -> 'categories') - 1
     or p_r not between 0 and jsonb_array_length(g.config -> 'points') - 1
     or g.played ? (p_c || '-' || p_r) then
    raise exception 'wrong_phase';
  end if;
  update public.quizbrett_games
  set phase = 'question', cur_c = p_c, cur_r = p_r, answers = '{}',
      timer_ms = (g.config -> 'categories' -> p_c -> 'questions' -> p_r
                  ->> 'seconds')::int * 1000,
      timer_running = false, timer_at = null, step = step + 1
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- 'start', 'pause', 'reset' or 'add' (30 seconds). Never starts by itself.
create function public.quizbrett_timer(
  p_room_id uuid, p_step int, p_action text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g      public.quizbrett_games := private.quizbrett_action(
           p_room_id, p_step, array['question'], true);
  v_left int;
begin
  v_left := case when g.timer_running
    then greatest(0, g.timer_ms
           - (extract(epoch from now() - g.timer_at) * 1000)::int)
    else g.timer_ms end;
  if p_action = 'start' then
    if g.timer_running or v_left <= 0 then
      raise exception 'wrong_phase';
    end if;
    update public.quizbrett_games
    set timer_running = true, timer_at = now(), timer_ms = v_left
    where room_id = p_room_id;
  elsif p_action = 'pause' then
    update public.quizbrett_games
    set timer_running = false, timer_at = null, timer_ms = v_left
    where room_id = p_room_id;
  elsif p_action = 'reset' then
    update public.quizbrett_games
    set timer_running = false, timer_at = null,
        timer_ms = (private.quizbrett_question(g) ->> 'seconds')::int * 1000
    where room_id = p_room_id;
  elsif p_action = 'add' then
    update public.quizbrett_games
    set timer_ms = v_left + 30000,
        timer_at = case when g.timer_running then now() end
    where room_id = p_room_id;
  else
    raise exception 'wrong_phase';
  end if;
  perform private.touch(p_room_id);
end $$;

-- A team writes or changes its answer, any time before it is uncovered. A
-- team phone writes for its own team; the screen or gamemaster for any team.
create function public.quizbrett_answer(
  p_room_id uuid, p_step int, p_team int, p_text text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g      public.quizbrett_games := private.quizbrett_action(
           p_room_id, p_step, array['question'], false);
  v_role text := private.quizbrett_role(p_room_id);
  v_text text := btrim(coalesce(p_text, ''));
begin
  if p_team not in (0, 1) then
    raise exception 'wrong_role';
  end if;
  if coalesce(v_role, '') <> all (array['screen', 'gm'])
     and private.quizbrett_team(v_role) is distinct from p_team then
    raise exception 'wrong_role';
  end if;
  if char_length(v_text) > 200
     or private.quizbrett_question(g) ->> 'type' = 'challenge' then
    raise exception 'invalid_answer';
  end if;
  update public.quizbrett_games
  set answers = case when v_text = '' then answers - p_team::text
                     else answers || jsonb_build_object(p_team::text, v_text) end
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Shows both answers to everyone. The timer stops.
create function public.quizbrett_uncover(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.quizbrett_games := private.quizbrett_action(
    p_room_id, p_step, array['question'], true);
begin
  if private.quizbrett_question(g) ->> 'type' = 'challenge' then
    raise exception 'wrong_phase';
  end if;
  update public.quizbrett_games
  set phase = 'uncovered', step = step + 1,
      timer_ms = case when timer_running
        then greatest(0, timer_ms - (extract(epoch from now() - timer_at) * 1000)::int)
        else timer_ms end,
      timer_running = false, timer_at = null
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Shows the solution to everyone. A challenge goes straight here.
create function public.quizbrett_solution(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.quizbrett_games := private.quizbrett_action(
    p_room_id, p_step, array['question', 'uncovered'], true);
begin
  if g.phase = 'question'
     and private.quizbrett_question(g) ->> 'type' <> 'challenge' then
    raise exception 'wrong_phase';
  end if;
  update public.quizbrett_games
  set phase = 'solution', step = step + 1, timer_running = false, timer_at = null
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Gives each team its points (worked out by the app) and closes the field.
-- The other team picks next.
create function public.quizbrett_judge(
  p_room_id uuid, p_step int, p_deltas int[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g      public.quizbrett_games := private.quizbrett_action(
           p_room_id, p_step, array['solution'], true);
  v_pts  int := (g.config -> 'points' ->> g.cur_r)::int;
begin
  if cardinality(p_deltas) is distinct from 2
     or p_deltas[1] not between 0 and v_pts
     or p_deltas[2] not between 0 and v_pts then
    raise exception 'wrong_phase';
  end if;
  update public.quizbrett_games
  set scores = array[scores[1] + p_deltas[1], scores[2] + p_deltas[2]],
      played = played || to_jsonb(g.cur_c || '-' || g.cur_r),
      history = history || jsonb_build_object(
        'kind', 'judge', 'c', g.cur_c, 'r', g.cur_r, 'picker', g.turn,
        'delta', to_jsonb(p_deltas), 'answers', g.answers),
      turn = 1 - g.turn
  where room_id = p_room_id;
  perform private.quizbrett_settle(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- Closes an open question without points; the field stays open.
create function public.quizbrett_cancel(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.quizbrett_games := private.quizbrett_action(
    p_room_id, p_step, array['question', 'uncovered', 'solution'], true);
begin
  perform private.quizbrett_settle(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- Corrects the points of one team by 50 either way.
create function public.quizbrett_adjust(
  p_room_id uuid, p_step int, p_team int, p_delta int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.quizbrett_games := private.quizbrett_action(
    p_room_id, p_step, array['board', 'question', 'uncovered', 'solution', 'over'], true);
begin
  if p_team not in (0, 1) or p_delta not in (-50, 50) then
    raise exception 'wrong_phase';
  end if;
  update public.quizbrett_games
  set scores[p_team + 1] = scores[p_team + 1] + p_delta,
      history = history || jsonb_build_object(
        'kind', 'adjust', 'team', p_team, 'delta', p_delta)
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Takes back the last change of the points. After a judged field, that field
-- opens again at its solution. Only on the board or at the end.
create function public.quizbrett_undo(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g      public.quizbrett_games := private.quizbrett_action(
           p_room_id, p_step, array['board', 'over'], true);
  v_last jsonb := g.history -> -1;
begin
  if v_last is null then
    raise exception 'wrong_phase';
  end if;
  if v_last ->> 'kind' = 'adjust' then
    update public.quizbrett_games
    set scores[(v_last ->> 'team')::int + 1] =
          scores[(v_last ->> 'team')::int + 1] - (v_last ->> 'delta')::int,
        history = history - (jsonb_array_length(history) - 1)
    where room_id = p_room_id;
  else
    update public.quizbrett_games
    set scores = array[
          scores[1] - (v_last -> 'delta' ->> 0)::int,
          scores[2] - (v_last -> 'delta' ->> 1)::int],
        played = played - ((v_last ->> 'c') || '-' || (v_last ->> 'r')),
        history = history - (jsonb_array_length(history) - 1),
        turn = (v_last ->> 'picker')::int,
        phase = 'solution', cur_c = (v_last ->> 'c')::int,
        cur_r = (v_last ->> 'r')::int, answers = v_last -> 'answers',
        timer_ms = 0, timer_running = false, timer_at = null
    where room_id = p_room_id;
    update public.rooms set status = 'playing' where id = p_room_id;
  end if;
  update public.quizbrett_games set step = step + 1 where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Marks a field as played or open again, without points.
create function public.quizbrett_mark(
  p_room_id uuid, p_step int, p_c int, p_r int, p_played boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  g     public.quizbrett_games := private.quizbrett_action(
          p_room_id, p_step, array['board', 'over'], true);
  v_key text := p_c || '-' || p_r;
begin
  if p_c not between 0 and jsonb_array_length(g.config -> 'categories') - 1
     or p_r not between 0 and jsonb_array_length(g.config -> 'points') - 1
     or p_played is null then
    raise exception 'wrong_phase';
  end if;
  update public.quizbrett_games
  set played = case when p_played
        then (played - v_key) || to_jsonb(v_key) else played - v_key end
  where room_id = p_room_id;
  perform private.quizbrett_settle(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- What each device may see
-- ---------------------------------------------------------------------------

create function public.quizbrett_snapshot(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  g        public.quizbrett_games;
  v_role   text;
  v_team   int;
  v_gm     boolean;
  v_q      jsonb;
  v_open   boolean;
  v_left   int;
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  select * into g from public.quizbrett_games where room_id = p_room_id;
  if not found then
    return null;
  end if;
  v_role := private.quizbrett_role(p_room_id);
  v_team := private.quizbrett_team(v_role);
  v_gm := v_role = 'gm';
  v_q := private.quizbrett_question(g);
  -- Everyone sees the solution once it is shown; the gamemaster always does.
  v_open := g.phase in ('solution') or v_gm;
  v_left := case when g.timer_running
    then greatest(0, g.timer_ms
           - (extract(epoch from now() - g.timer_at) * 1000)::int)
    else g.timer_ms end;

  return jsonb_build_object(
    'game', jsonb_build_object(
      'phase', g.phase, 'step', g.step, 'names', to_jsonb(g.names),
      'scores', to_jsonb(g.scores), 'turn', g.turn, 'played', g.played,
      'title', g.config ->> 'title',
      'points', g.config -> 'points',
      'categories', (select jsonb_agg(c ->> 'name')
                     from jsonb_array_elements(g.config -> 'categories') c),
      'timer', jsonb_build_object('left_ms', v_left, 'running', g.timer_running),
      'history', (select coalesce(jsonb_agg(jsonb_build_object(
                    'kind', h ->> 'kind', 'c', h -> 'c', 'picker', h -> 'picker',
                    'team', h -> 'team', 'delta', h -> 'delta')), '[]'::jsonb)
                  from jsonb_array_elements(g.history) h),
      'question', case when v_q is null then null else jsonb_build_object(
        'c', g.cur_c, 'r', g.cur_r,
        'category', g.config -> 'categories' -> g.cur_c ->> 'name',
        'points', g.config -> 'points' -> g.cur_r,
        'type', v_q ->> 'type', 'text', v_q ->> 'question',
        'unit', v_q ->> 'unit', 'seconds', v_q -> 'seconds',
        'picker', g.turn,
        'answer', case when v_open then v_q -> 'answer' end,
        'tolerance', case when v_open then v_q -> 'tolerance' end,
        'note', case when v_gm then v_q ->> 'note' end) end,
      'submitted', jsonb_build_array(g.answers ? '0', g.answers ? '1'),
      'answers', case
        when g.phase in ('uncovered', 'solution') or v_gm then g.answers
        when v_team is not null then coalesce(
          (select jsonb_object_agg(k, v) from jsonb_each(g.answers) e(k, v)
           where k = v_team::text), '{}'::jsonb)
        else '{}'::jsonb end),
    'me', jsonb_build_object('role', v_role, 'team', v_team),
    'roles', (select coalesce(jsonb_agg(jsonb_build_object(
                'user_id', q.user_id, 'role', q.role)), '[]'::jsonb)
              from public.quizbrett_players q
              where q.room_id = p_room_id));
end $$;

-- A device that leaves takes its role with it. The game goes on.
create function private.quizbrett_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.quizbrett_players
  where room_id = old.room_id and user_id = old.user_id;
  return null;
end $$;

create trigger quizbrett_player_removed
after delete on public.players
for each row execute function private.quizbrett_player_removed();

-- Clearing a room's game rows keeps the settings and roles for a rematch.
create or replace function private.clear_game_rows(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.just_one_games       where room_id = p_room_id;
  delete from public.imposter_games       where room_id = p_room_id;
  delete from public.wavelength_games     where room_id = p_room_id;
  delete from public.walter_games         where room_id = p_room_id;
  delete from public.liars_games          where room_id = p_room_id;
  delete from public.activity_games       where room_id = p_room_id;
  delete from public.dito_games           where room_id = p_room_id;
  delete from public.decodo_games         where room_id = p_room_id;
  delete from public.zaeh_games           where room_id = p_room_id;
  delete from public.pimal_games          where room_id = p_room_id;
  delete from public.mal_imposter_games   where room_id = p_room_id;
  delete from public.doppelagent_games    where room_id = p_room_id;
  delete from public.gspaengschtli_games  where room_id = p_room_id;
  delete from public.gschmackssach_games  where room_id = p_room_id;
  delete from public.werbinich_games      where room_id = p_room_id;
  delete from public.tueefgang_games      where room_id = p_room_id;
  delete from public.werwolf_games        where room_id = p_room_id;
  delete from public.werwolf_players      where room_id = p_room_id;
  delete from public.quizbrett_games      where room_id = p_room_id;
end $$;

alter table public.quizbrett_settings enable row level security;
alter table public.quizbrett_players  enable row level security;
alter table public.quizbrett_games    enable row level security;

revoke all on
  public.quizbrett_settings, public.quizbrett_players, public.quizbrett_games
from anon, authenticated;

revoke execute on function
  public.quizbrett_set_config(uuid, jsonb),
  public.quizbrett_set_starter(uuid, int),
  public.quizbrett_set_role(uuid, text),
  public.quizbrett_set_team_name(uuid, int, text),
  public.quizbrett_lobby(uuid),
  public.quizbrett_start(uuid),
  public.quizbrett_pick(uuid, int, int, int),
  public.quizbrett_timer(uuid, int, text),
  public.quizbrett_answer(uuid, int, int, text),
  public.quizbrett_uncover(uuid, int),
  public.quizbrett_solution(uuid, int),
  public.quizbrett_judge(uuid, int, int[]),
  public.quizbrett_cancel(uuid, int),
  public.quizbrett_adjust(uuid, int, int, int),
  public.quizbrett_undo(uuid, int),
  public.quizbrett_mark(uuid, int, int, int, boolean),
  public.quizbrett_snapshot(uuid)
from public, anon;

grant execute on function
  public.quizbrett_set_config(uuid, jsonb),
  public.quizbrett_set_starter(uuid, int),
  public.quizbrett_set_role(uuid, text),
  public.quizbrett_set_team_name(uuid, int, text),
  public.quizbrett_lobby(uuid),
  public.quizbrett_start(uuid),
  public.quizbrett_pick(uuid, int, int, int),
  public.quizbrett_timer(uuid, int, text),
  public.quizbrett_answer(uuid, int, int, text),
  public.quizbrett_uncover(uuid, int),
  public.quizbrett_solution(uuid, int),
  public.quizbrett_judge(uuid, int, int[]),
  public.quizbrett_cancel(uuid, int),
  public.quizbrett_adjust(uuid, int, int, int),
  public.quizbrett_undo(uuid, int),
  public.quizbrett_mark(uuid, int, int, int, boolean),
  public.quizbrett_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
