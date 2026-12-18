-- "Werwolf". 5 to 12 players with secret roles. The app is the narrator: at
-- night the wolves choose a victim (and the seer and the witch act), by day
-- everyone discusses and votes someone out.
--
-- Roles: villager, werewolf, seer, witch, hunter. Who has which role is secret:
-- clients only ever read it through werwolf_snapshot.

insert into public.game_types (id, min_players, max_players)
values ('werwolf', 5, 12);

-- Chosen by the host in the lobby. Without a row, every special role is in.
create table public.werwolf_settings (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  seer    boolean not null default true,
  witch   boolean not null default true,
  hunter  boolean not null default true
);

-- Secret in parts: only read through werwolf_snapshot, never directly.
create table public.werwolf_games (
  room_id        uuid primary key references public.rooms (id) on delete cascade,
  phase          text not null check (phase in (
                   'reveal', 'night_wolves', 'night_seer', 'night_witch',
                   'hunter', 'day', 'vote', 'vote_result', 'game_over')),
  -- Counts every new screen, against stale and double taps.
  step           int not null default 0,
  day            int not null default 1,
  -- The witch's two single-use potions.
  heal_left      boolean not null default true,
  poison_left    boolean not null default true,
  -- The night: who each wolf wants, what they agreed on, what the others did.
  wolf_votes     jsonb not null default '{}',
  wolf_target    uuid,
  seer_target    uuid,
  witch_heal     boolean not null default false,
  poison_target  uuid,
  -- Who died since the night began: [{id, role, cause}], roles are public then.
  events         jsonb not null default '[]',
  hunter_used    boolean not null default false,
  -- Where the hunter's shot continues: after the night or after the vote.
  hunter_from    text check (hunter_from in ('night', 'vote')),
  -- The vote: who voted for whom, and what is left after a tie.
  votes          jsonb not null default '{}',
  candidates     uuid[],
  runoff_used    boolean not null default false,
  tied           uuid[],
  vote_log       jsonb not null default '{}',
  vote_outcome   text check (vote_outcome in ('eliminated', 'runoff', 'nobody')),
  winner         text check (winner in ('village', 'wolves')),
  -- The game ended because someone left.
  left_early     boolean not null default false
);

create table public.werwolf_players (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  role    text not null check (role in (
            'villager', 'werewolf', 'seer', 'witch', 'hunter')),
  alive   boolean not null default true,
  -- Has seen the own role.
  ready   boolean not null default false,
  primary key (room_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- Common checks for every in-game action. p_step guards against stale or double
-- taps.
create function private.werwolf_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.werwolf_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.werwolf_games;
begin
  select * into v_game from public.werwolf_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or p_step is distinct from v_game.step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  if not exists (select 1 from public.werwolf_players
                 where room_id = p_room_id and user_id = auth.uid()) then
    raise exception 'wrong_role';
  end if;
  return v_game;
end $$;

create function private.werwolf_is(p_room_id uuid, p_user uuid, p_role text)
returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.werwolf_players
                 where room_id = p_room_id and user_id = p_user
                   and role = p_role and alive)
$$;

create function private.werwolf_alive(p_room_id uuid, p_user uuid)
returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.werwolf_players
                 where room_id = p_room_id and user_id = p_user and alive)
$$;

-- 'village' once no wolf is left, 'wolves' once they are as many as the rest.
create function private.werwolf_winner(p_room_id uuid) returns text
language sql stable set search_path = '' as $$
  select case when w = 0 then 'village' when w >= o then 'wolves' end
  from (select count(*) filter (where role = 'werewolf' and alive) as w,
               count(*) filter (where role <> 'werewolf' and alive) as o
        from public.werwolf_players where room_id = p_room_id) c
$$;

-- Kills one player; returns the event for the list of the day, or null if
-- they were dead already.
create function private.werwolf_kill(
  p_room_id uuid, p_user uuid, p_cause text)
returns jsonb
language plpgsql set search_path = '' as $$
declare
  v_role text;
begin
  update public.werwolf_players set alive = false
  where room_id = p_room_id and user_id = p_user and alive
  returning role into v_role;
  if v_role is null then
    return null;
  end if;
  return jsonb_build_object('id', p_user, 'role', v_role, 'cause', p_cause);
end $$;

create function private.werwolf_add_event(p_events jsonb, p_event jsonb)
returns jsonb
language sql immutable set search_path = '' as $$
  select case when p_event is null then p_events else p_events || p_event end
$$;

create function private.werwolf_night(p_room_id uuid, p_day int) returns void
language sql set search_path = '' as $$
  update public.werwolf_games
  set phase = 'night_wolves', step = step + 1, day = p_day,
      wolf_votes = '{}', wolf_target = null, seer_target = null,
      witch_heal = false, poison_target = null, events = '[]',
      votes = '{}', candidates = null, runoff_used = false, tied = null,
      vote_outcome = null, vote_log = '{}', hunter_from = null
  where room_id = p_room_id
$$;

-- After deaths: the hunter shoots first, then the game may be over, else on to
-- the day (after a night) or the next night (after a vote).
create function private.werwolf_continue(p_room_id uuid, p_from text)
returns void
language plpgsql set search_path = '' as $$
declare
  v_game   public.werwolf_games;
  v_winner text;
begin
  select * into v_game from public.werwolf_games where room_id = p_room_id;
  if not v_game.hunter_used and exists (
       select 1 from public.werwolf_players
       where room_id = p_room_id and role = 'hunter' and not alive) then
    update public.werwolf_games
    set phase = 'hunter', step = step + 1, hunter_from = p_from
    where room_id = p_room_id;
    return;
  end if;
  v_winner := private.werwolf_winner(p_room_id);
  if v_winner is not null then
    update public.werwolf_games
    set phase = 'game_over', step = step + 1, winner = v_winner
    where room_id = p_room_id;
    update public.rooms set status = 'finished' where id = p_room_id;
  elsif p_from = 'night' then
    update public.werwolf_games
    set phase = 'day', step = step + 1
    where room_id = p_room_id;
  else
    perform private.werwolf_night(p_room_id, v_game.day + 1);
  end if;
end $$;

-- Morning: the wolves' victim dies unless healed, and the poisoned one.
create function private.werwolf_resolve_night(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game   public.werwolf_games;
  v_events jsonb := '[]';
begin
  select * into v_game from public.werwolf_games where room_id = p_room_id;
  if v_game.wolf_target is not null and not v_game.witch_heal then
    v_events := private.werwolf_add_event(
      v_events, private.werwolf_kill(p_room_id, v_game.wolf_target, 'wolves'));
  end if;
  if v_game.poison_target is not null then
    v_events := private.werwolf_add_event(
      v_events, private.werwolf_kill(p_room_id, v_game.poison_target, 'poison'));
  end if;
  update public.werwolf_games set events = v_events where room_id = p_room_id;
  perform private.werwolf_continue(p_room_id, 'night');
end $$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

create function public.werwolf_set_settings(
  p_room_id uuid, p_seer boolean, p_witch boolean, p_hunter boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'werwolf'
     or p_seer is null or p_witch is null or p_hunter is null then
    raise exception 'wrong_phase';
  end if;
  insert into public.werwolf_settings (room_id, seer, witch, hunter)
  values (p_room_id, p_seer, p_witch, p_hunter)
  on conflict (room_id) do update
    set seer = excluded.seer, witch = excluded.witch, hunter = excluded.hunter;
  perform private.touch(p_room_id);
end $$;

create function public.werwolf_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return coalesce(
    (select jsonb_build_object('seer', seer, 'witch', witch, 'hunter', hunter)
     from public.werwolf_settings where room_id = p_room_id),
    jsonb_build_object('seer', true, 'witch', true, 'hunter', true));
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

-- From the lobby, or straight from the end of a game ("play again").
create function public.werwolf_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room    public.rooms := private.lock_room(p_room_id);
  v_players uuid[];
  v_n       int;
  v_wolves  int;
  v_roles   text[];
  v_step    int;
  v_set     public.werwolf_settings;
begin
  perform private.require_host(p_room_id);
  if v_room.status not in ('lobby', 'finished')
     or v_room.game_type <> 'werwolf' then
    raise exception 'wrong_phase';
  end if;
  select array_agg(user_id order by random()) into v_players
  from public.players where room_id = p_room_id;
  v_n := coalesce(cardinality(v_players), 0);
  if v_n not between 5 and 12 then
    raise exception 'not_enough_players';
  end if;

  select * into v_set from public.werwolf_settings where room_id = p_room_id;
  if not found then
    v_set := row(p_room_id, true, true, true);
  end if;
  -- Keep in sync with roleSetup in the app.
  v_wolves := case when v_n <= 6 then 1 when v_n <= 10 then 2 else 3 end;
  v_roles := array_fill('werewolf'::text, array[v_wolves])
    || case when v_set.seer then array['seer'] else '{}'::text[] end
    || case when v_set.witch then array['witch'] else '{}'::text[] end
    || case when v_set.hunter then array['hunter'] else '{}'::text[] end;
  v_roles := v_roles
    || array_fill('villager'::text, array[v_n - cardinality(v_roles)]);

  -- The step keeps counting, so that a tap from the last game can't count.
  select coalesce(max(step), -1) + 1 into v_step
  from public.werwolf_games where room_id = p_room_id;
  delete from public.werwolf_games where room_id = p_room_id;
  delete from public.werwolf_players where room_id = p_room_id;

  -- The players are in random order, so the roles go to random people.
  insert into public.werwolf_players (room_id, user_id, role)
  select p_room_id, t.u, t.r from unnest(v_players, v_roles) as t(u, r);
  insert into public.werwolf_games (room_id, phase, step)
  values (p_room_id, 'reveal', v_step);

  update public.rooms set status = 'playing', open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- "I know my role". The first night starts when everyone does.
create function public.werwolf_ready(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werwolf_action(p_room_id, p_step, array['reveal']);
  update public.werwolf_players set ready = true
  where room_id = p_room_id and user_id = auth.uid();
  if not exists (select 1 from public.werwolf_players
                 where room_id = p_room_id and not ready) then
    perform private.werwolf_night(p_room_id, 1);
  end if;
  perform private.touch(p_room_id);
end $$;

-- A wolf names who to eat. The night goes on once the wolves agree.
create function public.werwolf_wolf_vote(
  p_room_id uuid, p_step int, p_target uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_votes    jsonb;
  v_wolves   int;
  v_voted    int;
  v_distinct int;
begin
  perform private.werwolf_action(p_room_id, p_step, array['night_wolves']);
  if not private.werwolf_is(p_room_id, auth.uid(), 'werewolf') then
    raise exception 'wrong_role';
  end if;
  if not exists (select 1 from public.werwolf_players
                 where room_id = p_room_id and user_id = p_target
                   and alive and role <> 'werewolf') then
    raise exception 'invalid_action';
  end if;
  update public.werwolf_games
  set wolf_votes = wolf_votes || jsonb_build_object(auth.uid()::text, p_target)
  where room_id = p_room_id
  returning wolf_votes into v_votes;

  select count(*) into v_wolves from public.werwolf_players
  where room_id = p_room_id and role = 'werewolf' and alive;
  select count(*), count(distinct v.value) into v_voted, v_distinct
  from public.werwolf_players p
  join jsonb_each_text(v_votes) v on v.key = p.user_id::text
  where p.room_id = p_room_id and p.role = 'werewolf' and p.alive;

  if v_voted = v_wolves and v_distinct = 1 then
    update public.werwolf_games
    set phase = 'night_seer', step = step + 1,
        wolf_target = p_target
    where room_id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- The seer looks at one player; the answer is in the snapshot.
create function public.werwolf_seer(
  p_room_id uuid, p_step int, p_target uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werwolf_games :=
           private.werwolf_action(p_room_id, p_step, array['night_seer']);
begin
  if not private.werwolf_is(p_room_id, auth.uid(), 'seer') then
    raise exception 'wrong_role';
  end if;
  if v_game.seer_target is not null
     or p_target = auth.uid()
     or not private.werwolf_alive(p_room_id, p_target) then
    raise exception 'invalid_action';
  end if;
  update public.werwolf_games set seer_target = p_target
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

create function public.werwolf_seer_done(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werwolf_games :=
           private.werwolf_action(p_room_id, p_step, array['night_seer']);
begin
  if not private.werwolf_is(p_room_id, auth.uid(), 'seer') then
    raise exception 'wrong_role';
  end if;
  if v_game.seer_target is null then
    raise exception 'invalid_action';
  end if;
  update public.werwolf_games
  set phase = 'night_witch', step = step + 1
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- The witch may save the wolves' victim and/or poison someone, each potion once.
create function public.werwolf_witch(
  p_room_id uuid, p_step int, p_heal boolean, p_poison uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werwolf_games :=
           private.werwolf_action(p_room_id, p_step, array['night_witch']);
begin
  if not private.werwolf_is(p_room_id, auth.uid(), 'witch') then
    raise exception 'wrong_role';
  end if;
  if p_heal is null
     or (p_heal and (not v_game.heal_left or v_game.wolf_target is null)) then
    raise exception 'invalid_action';
  end if;
  if p_poison is not null
     and (not v_game.poison_left or p_poison = auth.uid()
          or not private.werwolf_alive(p_room_id, p_poison)) then
    raise exception 'invalid_action';
  end if;
  update public.werwolf_games
  set witch_heal = p_heal, poison_target = p_poison,
      heal_left = heal_left and not p_heal,
      poison_left = poison_left and p_poison is null
  where room_id = p_room_id;
  perform private.werwolf_resolve_night(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The seer or the witch is dead or not in the game: the night goes on without
-- them. Phones call this after a random pause, so that nobody can tell.
create function public.werwolf_skip(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werwolf_games :=
           private.werwolf_action(p_room_id, p_step,
                                  array['night_seer', 'night_witch']);
begin
  if exists (select 1 from public.werwolf_players
             where room_id = p_room_id and alive
               and role = case v_game.phase when 'night_seer' then 'seer'
                                            else 'witch' end) then
    raise exception 'wrong_role';
  end if;
  if v_game.phase = 'night_seer' then
    update public.werwolf_games
    set phase = 'night_witch', step = step + 1
    where room_id = p_room_id;
  else
    perform private.werwolf_resolve_night(p_room_id);
  end if;
  perform private.touch(p_room_id);
end $$;

-- The dead hunter takes someone along.
create function public.werwolf_hunter(
  p_room_id uuid, p_step int, p_target uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werwolf_games :=
           private.werwolf_action(p_room_id, p_step, array['hunter']);
begin
  if not exists (select 1 from public.werwolf_players
                 where room_id = p_room_id and user_id = auth.uid()
                   and role = 'hunter' and not alive) then
    raise exception 'wrong_role';
  end if;
  if not private.werwolf_alive(p_room_id, p_target) then
    raise exception 'invalid_action';
  end if;
  update public.werwolf_games
  set events = private.werwolf_add_event(
        events, private.werwolf_kill(p_room_id, p_target, 'hunter')),
      hunter_used = true
  where room_id = p_room_id;
  perform private.werwolf_continue(p_room_id, v_game.hunter_from);
  perform private.touch(p_room_id);
end $$;

-- Any living player may end the discussion.
create function public.werwolf_to_vote(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werwolf_action(p_room_id, p_step, array['day']);
  if not private.werwolf_alive(p_room_id, auth.uid()) then
    raise exception 'wrong_role';
  end if;
  update public.werwolf_games
  set phase = 'vote', step = step + 1, votes = '{}', candidates = null,
      runoff_used = false
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- A secret vote. When all living players voted, the result is out.
create function public.werwolf_vote(
  p_room_id uuid, p_step int, p_target uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game  public.werwolf_games :=
            private.werwolf_action(p_room_id, p_step, array['vote']);
  v_votes jsonb;
  v_tied  uuid[];
begin
  if not private.werwolf_alive(p_room_id, auth.uid())
     or v_game.votes ? auth.uid()::text then
    raise exception 'wrong_role';
  end if;
  if p_target = auth.uid()
     or not private.werwolf_alive(p_room_id, p_target)
     or (v_game.candidates is not null and p_target <> all (v_game.candidates)) then
    raise exception 'invalid_action';
  end if;
  update public.werwolf_games
  set votes = votes || jsonb_build_object(auth.uid()::text, p_target)
  where room_id = p_room_id
  returning votes into v_votes;

  if (select count(*) from public.werwolf_players p
      where p.room_id = p_room_id and p.alive)
     = (select count(*) from public.werwolf_players p
        join jsonb_each_text(v_votes) v on v.key = p.user_id::text
        where p.room_id = p_room_id and p.alive) then
    with counts as (
      select v.value::uuid as target, count(*) as n
      from jsonb_each_text(v_votes) v group by 1)
    select array_agg(target) into v_tied from counts
    where n = (select max(n) from counts);

    if cardinality(v_tied) = 1 then
      update public.werwolf_games
      set events = private.werwolf_add_event(
            '[]', private.werwolf_kill(p_room_id, v_tied[1], 'vote')),
          vote_outcome = 'eliminated'
      where room_id = p_room_id;
    else
      update public.werwolf_games
      set events = '[]', tied = v_tied,
          vote_outcome = case when runoff_used then 'nobody' else 'runoff' end
      where room_id = p_room_id;
    end if;
    update public.werwolf_games
    set phase = 'vote_result', step = step + 1, vote_log = v_votes
    where room_id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- After the result of a vote: on to the hunter, a runoff, or the next night.
create function public.werwolf_next(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werwolf_games :=
           private.werwolf_action(p_room_id, p_step, array['vote_result']);
begin
  if v_game.vote_outcome = 'eliminated' then
    perform private.werwolf_continue(p_room_id, 'vote');
  elsif v_game.vote_outcome = 'runoff' then
    update public.werwolf_games
    set phase = 'vote', step = step + 1, votes = '{}', candidates = tied,
        runoff_used = true
    where room_id = p_room_id;
  else
    perform private.werwolf_night(p_room_id, v_game.day + 1);
  end if;
  perform private.touch(p_room_id);
end $$;

-- The game needs everyone: if one leaves or is removed, it is over.
create function private.werwolf_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.rooms
             where id = old.room_id and status = 'playing')
     and exists (select 1 from public.werwolf_players
                 where room_id = old.room_id and user_id = old.user_id) then
    update public.werwolf_games
    set phase = 'game_over', step = step + 1, left_early = true
    where room_id = old.room_id;
    update public.rooms set status = 'finished' where id = old.room_id;
  end if;
  return null;
end $$;

create trigger werwolf_player_removed
after delete on public.players
for each row execute function private.werwolf_player_removed();

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

-- One consistent view of the game, for the caller only: the own role, the other
-- wolves for a wolf, the dead's roles, everything once it is over.
create function public.werwolf_snapshot(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  g        public.werwolf_games;
  me       public.werwolf_players;
  v_in     boolean;
  v_wolf   boolean;
  v_all    boolean;
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  select * into g from public.werwolf_games where room_id = p_room_id;
  if not found then
    return null;
  end if;
  select * into me from public.werwolf_players
  where room_id = p_room_id and user_id = auth.uid();
  v_in := found;
  v_wolf := v_in and me.alive and me.role = 'werewolf';
  v_all := g.phase = 'game_over' or (v_in and not me.alive);

  return jsonb_build_object(
    'game', jsonb_build_object(
      'phase', g.phase, 'step', g.step, 'day', g.day,
      'events', g.events, 'hunter_from', g.hunter_from,
      'candidates', to_jsonb(g.candidates), 'runoff', g.runoff_used,
      'vote_outcome', g.vote_outcome,
      'vote_log', case when g.phase = 'vote_result' then g.vote_log
                       else '{}'::jsonb end,
      'voted', (select coalesce(jsonb_agg(k), '[]'::jsonb)
                from jsonb_object_keys(g.votes) as k),
      'winner', g.winner, 'left_early', g.left_early),
    'me', case when v_in then jsonb_build_object(
            'role', me.role, 'alive', me.alive,
            'my_vote', g.votes ->> auth.uid()::text) end,
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', p.user_id, 'alive', p.alive, 'ready', p.ready,
        'role', case when v_all or not p.alive or p.user_id = auth.uid()
                          or (v_wolf and p.role = 'werewolf')
                     then p.role end)
        order by p.user_id), '[]'::jsonb)
      from public.werwolf_players p where p.room_id = p_room_id),
    -- Which special roles are in the game: that is no secret, the host chose
    -- them in the lobby. Phones need it to skip a night step with a pause.
    'special', (select jsonb_build_object(
                  'seer', coalesce(bool_or(role = 'seer'), false),
                  'witch', coalesce(bool_or(role = 'witch'), false),
                  'hunter', coalesce(bool_or(role = 'hunter'), false))
                from public.werwolf_players where room_id = p_room_id),
    'wolf_votes', case when v_wolf and g.phase = 'night_wolves'
                       then g.wolf_votes else '{}'::jsonb end,
    'seer', case when v_in and me.alive and me.role = 'seer'
                      and g.phase = 'night_seer' and g.seer_target is not null
                 then jsonb_build_object(
                   'target', g.seer_target,
                   'is_wolf', (select p.role = 'werewolf'
                               from public.werwolf_players p
                               where p.room_id = p_room_id
                                 and p.user_id = g.seer_target)) end,
    'witch', case when v_in and me.alive and me.role = 'witch'
                       and g.phase = 'night_witch'
                  then jsonb_build_object(
                    'victim', case when g.heal_left then g.wolf_target end,
                    'heal_left', g.heal_left,
                    'poison_left', g.poison_left) end);
end $$;

-- ---------------------------------------------------------------------------
-- Changing the game of a room
-- ---------------------------------------------------------------------------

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
end $$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

-- No client may read these tables: the roles are secret. Everything goes
-- through the functions above.
alter table public.werwolf_settings enable row level security;
alter table public.werwolf_games    enable row level security;
alter table public.werwolf_players  enable row level security;

revoke all on
  public.werwolf_settings, public.werwolf_games, public.werwolf_players
from anon, authenticated;

revoke execute on function
  public.werwolf_set_settings(uuid, boolean, boolean, boolean),
  public.werwolf_lobby(uuid),
  public.werwolf_start(uuid),
  public.werwolf_ready(uuid, int),
  public.werwolf_wolf_vote(uuid, int, uuid),
  public.werwolf_seer(uuid, int, uuid),
  public.werwolf_seer_done(uuid, int),
  public.werwolf_witch(uuid, int, boolean, uuid),
  public.werwolf_skip(uuid, int),
  public.werwolf_hunter(uuid, int, uuid),
  public.werwolf_to_vote(uuid, int),
  public.werwolf_vote(uuid, int, uuid),
  public.werwolf_next(uuid, int),
  public.werwolf_snapshot(uuid)
from public, anon;

grant execute on function
  public.werwolf_set_settings(uuid, boolean, boolean, boolean),
  public.werwolf_lobby(uuid),
  public.werwolf_start(uuid),
  public.werwolf_ready(uuid, int),
  public.werwolf_wolf_vote(uuid, int, uuid),
  public.werwolf_seer(uuid, int, uuid),
  public.werwolf_seer_done(uuid, int),
  public.werwolf_witch(uuid, int, boolean, uuid),
  public.werwolf_skip(uuid, int),
  public.werwolf_hunter(uuid, int, uuid),
  public.werwolf_to_vote(uuid, int),
  public.werwolf_vote(uuid, int, uuid),
  public.werwolf_next(uuid, int),
  public.werwolf_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
