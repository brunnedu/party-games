-- "Schlossknacker". Crack a hidden code of four colours out of six; after each
-- guess you learn how many are in the right place, and how many more have the
-- right colour in the wrong place. The host chooses who makes the codes: one
-- player for everyone else ('player', in turns), everyone for one other person
-- ('circle'), or the app, the same code for all ('app').
--
-- Secrecy: codes and guesses stay in the private schema. Clients only get what
-- schlossknacker_snapshot shows them.

insert into public.game_types (id, min_players, max_players)
values ('schlossknacker', 2, 12);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Chosen by the host; kept across games in a room.
create table public.schlossknacker_settings (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  maker   text not null default 'circle' check (maker in ('player', 'circle', 'app'))
);

create table public.schlossknacker_games (
  room_id          uuid primary key references public.rooms (id) on delete cascade,
  phase            text not null check (phase in ('setting', 'guessing', 'result')),
  -- Counts every new screen, against stale and double taps.
  step             int not null default 0,
  round_no         int not null default 0,
  maker            text not null check (maker in ('player', 'circle', 'app')),
  -- Who makes this round's code ('player' only).
  maker_id         uuid,
  phase_started_at timestamptz not null default now()
);

-- One row per player who is cracking a code this round.
create table private.schlossknacker_locks (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  -- Who makes their code; null if it is the app's.
  setter_id uuid,
  code      int[],
  -- [{ code: [4 colours], exact, near }], oldest first.
  guesses   jsonb not null default '[]',
  solved_at timestamptz,
  -- This round's points, from the result on.
  points    int not null default 0,
  primary key (room_id, player_id)
);

create table private.schlossknacker_scores (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  score     int not null default 0,
  primary key (room_id, player_id)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create function private.schlossknacker_random() returns int[]
language sql volatile set search_path = '' as $$
  select array_agg(floor(random() * 6)::int) from generate_series(1, 4)
$$;

create function private.schlossknacker_valid(p_code int[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    array_ndims(p_code) = 1 and cardinality(p_code) = 4
    and (select bool_and(coalesce(c between 0 and 5, false)) from unnest(p_code) c),
    false)
$$;

-- { code, exact, near } for one guess.
create function private.schlossknacker_hint(p_code int[], p_guess int[]) returns jsonb
language sql immutable set search_path = '' as $$
  with exact as (
    select count(*)::int as n from generate_series(1, 4) i where p_code[i] = p_guess[i]
  ), colors as (
    select sum(least(
             (select count(*) from unnest(p_code) x where x = c),
             (select count(*) from unnest(p_guess) x where x = c)))::int as n
    from generate_series(0, 5) c
  )
  select jsonb_build_object('code', to_jsonb(p_guess), 'exact', exact.n,
                            'near', colors.n - exact.n)
  from exact, colors
$$;

-- Common checks for every in-game action.
create function private.schlossknacker_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.schlossknacker_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.schlossknacker_games;
begin
  select * into v_game from public.schlossknacker_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or v_game.step is distinct from p_step
     or v_game.phase <> all (p_phases)
     or not exists (select 1 from public.players
                    where room_id = p_room_id and user_id = auth.uid()) then
    raise exception 'wrong_phase';
  end if;
  return v_game;
end $$;

-- Starts the guessing once every code is there.
create function private.schlossknacker_check_codes(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from private.schlossknacker_locks
                 where room_id = p_room_id and code is null) then
    update public.schlossknacker_games
    set phase = 'guessing', step = step + 1, phase_started_at = clock_timestamp()
    where room_id = p_room_id and phase = 'setting';
  end if;
end $$;

-- Solved locks first: the fewest guesses, then the earliest. One point for
-- every player ranked below you; only the solved score.
create function private.schlossknacker_finish(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  with ranked as (
    select player_id, solved_at is not null as solved,
           (count(*) over () - row_number() over (
              order by solved_at is null, jsonb_array_length(guesses), solved_at))::int
           as below
    from private.schlossknacker_locks where room_id = p_room_id
  )
  update private.schlossknacker_locks l
  set points = case when r.solved then r.below else 0 end
  from ranked r
  where l.room_id = p_room_id and l.player_id = r.player_id;

  insert into private.schlossknacker_scores as s (room_id, player_id, score)
  select room_id, player_id, points from private.schlossknacker_locks
  where room_id = p_room_id
  on conflict (room_id, player_id) do update set score = s.score + excluded.score;

  update public.schlossknacker_games set phase = 'result', step = step + 1
  where room_id = p_room_id;
  -- Newcomers can join between rounds.
  update public.rooms set open_to_join = true where id = p_room_id;
end $$;

-- The round ends once nobody can guess any more.
create function private.schlossknacker_check_done(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.schlossknacker_games
             where room_id = p_room_id and phase = 'guessing')
     and not exists (select 1 from private.schlossknacker_locks
                     where room_id = p_room_id and solved_at is null
                       and jsonb_array_length(guesses) < 10) then
    perform private.schlossknacker_finish(p_room_id);
  end if;
end $$;

create function private.schlossknacker_new_round(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game  public.schlossknacker_games;
  v_maker text := coalesce(
    (select maker from public.schlossknacker_settings where room_id = p_room_id), 'circle');
  v_last_seat int;
  v_maker_id  uuid;
  v_code  int[];
  v_ids   uuid[];
  v_n     int;
begin
  select * into v_game from public.schlossknacker_games where room_id = p_room_id;
  delete from private.schlossknacker_locks where room_id = p_room_id;

  if v_maker = 'player' then
    -- The next seat after the last maker's.
    select seat_order into v_last_seat from public.players
    where room_id = p_room_id and user_id = v_game.maker_id;
    select user_id into v_maker_id from public.players
    where room_id = p_room_id
    order by (seat_order <= coalesce(v_last_seat, -1)), seat_order
    limit 1;
    insert into private.schlossknacker_locks (room_id, player_id, setter_id)
    select p_room_id, user_id, v_maker_id from public.players
    where room_id = p_room_id and user_id <> v_maker_id;
  elsif v_maker = 'circle' then
    -- One random circle: everyone makes exactly one code, never their own.
    select array_agg(user_id order by random()) into v_ids
    from public.players where room_id = p_room_id;
    v_n := cardinality(v_ids);
    insert into private.schlossknacker_locks (room_id, player_id, setter_id)
    select p_room_id, v_ids[i % v_n + 1], v_ids[i] from generate_series(1, v_n) i;
  else
    v_code := private.schlossknacker_random();
    insert into private.schlossknacker_locks (room_id, player_id, code)
    select p_room_id, user_id, v_code from public.players where room_id = p_room_id;
  end if;

  update public.schlossknacker_games set
    phase = case when v_maker = 'app' then 'guessing' else 'setting' end,
    step = step + 1,
    round_no = round_no + 1,
    maker = v_maker,
    -- Kept in the other modes, so that the turns go on where they stopped.
    maker_id = coalesce(v_maker_id, maker_id),
    phase_started_at = clock_timestamp()
  where room_id = p_room_id;
  update public.rooms set open_to_join = false where id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

create function public.schlossknacker_set_settings(p_room_id uuid, p_maker text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'schlossknacker' then
    raise exception 'wrong_phase';
  end if;
  if p_maker is null or p_maker not in ('player', 'circle', 'app') then
    raise exception 'invalid_action';
  end if;
  insert into public.schlossknacker_settings (room_id, maker)
  values (p_room_id, p_maker)
  on conflict (room_id) do update set maker = excluded.maker;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

create function public.schlossknacker_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_step int;
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'schlossknacker' then
    raise exception 'wrong_phase';
  end if;
  if (select count(*) from public.players where room_id = p_room_id) < 2 then
    raise exception 'not_enough_players';
  end if;
  -- Counting on keeps taps from an earlier game outdated.
  select step into v_step from public.schlossknacker_games where room_id = p_room_id;
  delete from public.schlossknacker_games   where room_id = p_room_id;
  delete from private.schlossknacker_scores where room_id = p_room_id;
  insert into public.schlossknacker_games (room_id, phase, step, maker)
  values (p_room_id, 'setting', coalesce(v_step, 0), 'app');
  update public.rooms set status = 'playing' where id = p_room_id;
  perform private.schlossknacker_new_round(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- Sets or changes the code(s) the caller is in charge of, until the last one is
-- in.
create function public.schlossknacker_set_code(p_room_id uuid, p_step int, p_code int[])
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.schlossknacker_action(p_room_id, p_step, array['setting']);
  if not private.schlossknacker_valid(p_code) then
    raise exception 'invalid_action';
  end if;
  update private.schlossknacker_locks set code = p_code
  where room_id = p_room_id and setter_id = auth.uid();
  if not found then
    raise exception 'wrong_role';
  end if;
  perform private.schlossknacker_check_codes(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The host doesn't wait any longer: missing codes are drawn at random.
create function public.schlossknacker_fill(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.schlossknacker_action(p_room_id, p_step, array['setting']);
  perform private.require_host(p_room_id);
  update private.schlossknacker_locks
  set code = private.schlossknacker_random(), setter_id = null
  where room_id = p_room_id and code is null;
  perform private.schlossknacker_check_codes(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- p_number is which guess this is (from 1), so that a double tap doesn't use up
-- two.
create function public.schlossknacker_guess(
  p_room_id uuid, p_step int, p_number int, p_code int[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_lock private.schlossknacker_locks;
  v_hint jsonb;
begin
  perform private.schlossknacker_action(p_room_id, p_step, array['guessing']);
  if not private.schlossknacker_valid(p_code) then
    raise exception 'invalid_action';
  end if;
  select * into v_lock from private.schlossknacker_locks
  where room_id = p_room_id and player_id = auth.uid();
  if not found then
    raise exception 'wrong_role';
  end if;
  if v_lock.solved_at is not null
     or p_number is distinct from jsonb_array_length(v_lock.guesses) + 1
     or p_number > 10 then
    raise exception 'wrong_phase';
  end if;
  v_hint := private.schlossknacker_hint(v_lock.code, p_code);
  update private.schlossknacker_locks
  set guesses = guesses || jsonb_build_array(v_hint),
      solved_at = case when (v_hint ->> 'exact')::int = 4 then clock_timestamp() end
  where room_id = p_room_id and player_id = auth.uid();
  perform private.schlossknacker_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

create function public.schlossknacker_end_round(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.schlossknacker_action(p_room_id, p_step, array['guessing']);
  perform private.require_host(p_room_id);
  perform private.schlossknacker_finish(p_room_id);
  perform private.touch(p_room_id);
end $$;

create function public.schlossknacker_next_round(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.schlossknacker_action(p_room_id, p_step, array['result']);
  perform private.require_host(p_room_id);
  if (select count(*) from public.players where room_id = p_room_id) < 2 then
    raise exception 'not_enough_players';
  end if;
  perform private.schlossknacker_new_round(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create function public.schlossknacker_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object('maker', coalesce(
    (select maker from public.schlossknacker_settings where room_id = p_room_id), 'circle'));
end $$;

-- Per viewer. Another player's guesses, and the code they are cracking, are
-- shown to whoever made that code, to those who are done with their own, and to
-- everyone at the end. Otherwise only the number of guesses and the best hint.
create function public.schlossknacker_snapshot(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  g      public.schlossknacker_games;
  v_done boolean;
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  select * into g from public.schlossknacker_games where room_id = p_room_id;
  if not found then
    return null;
  end if;
  -- Done with one's own lock (or making this round's only code).
  v_done := g.phase = 'result'
    or (g.maker = 'player' and g.maker_id = auth.uid())
    or exists (select 1 from private.schlossknacker_locks
               where room_id = p_room_id and player_id = auth.uid()
                 and (solved_at is not null or jsonb_array_length(guesses) >= 10));

  return jsonb_build_object(
    'game', jsonb_build_object(
      'phase', g.phase, 'step', g.step, 'round_no', g.round_no, 'maker', g.maker,
      'maker_id', case when g.maker = 'player' then g.maker_id end),
    'locks', coalesce((
      select jsonb_agg(jsonb_build_object(
          'player_id', l.player_id,
          'setter_id', l.setter_id,
          'ready', l.code is not null,
          'count', jsonb_array_length(l.guesses),
          'best', (select jsonb_build_object('exact', h -> 'exact', 'near', h -> 'near')
                   from jsonb_array_elements(l.guesses) h
                   order by (h ->> 'exact')::int desc, (h ->> 'near')::int desc
                   limit 1),
          'solved', l.solved_at is not null,
          'points', l.points,
          -- One's own code only once it is cracked or out of guesses.
          'code', case
                    when l.setter_id = auth.uid() or g.phase = 'result' then to_jsonb(l.code)
                    when v_done and g.phase = 'guessing' then to_jsonb(l.code)
                  end,
          'guesses', case
                       when l.player_id = auth.uid() or l.setter_id = auth.uid() or v_done
                       then l.guesses
                     end)
        -- The ranking at the end, the seats before.
        order by case when g.phase = 'result' then l.solved_at is null end,
                 case when g.phase = 'result' then jsonb_array_length(l.guesses) end,
                 case when g.phase = 'result' then l.solved_at end,
                 p.seat_order)
      from private.schlossknacker_locks l
      join public.players p on p.room_id = l.room_id and p.user_id = l.player_id
      where l.room_id = p_room_id), '[]'::jsonb),
    'scores', coalesce((
      select jsonb_object_agg(s.player_id, s.score)
      from private.schlossknacker_scores s where s.room_id = p_room_id), '{}'::jsonb));
end $$;

-- ---------------------------------------------------------------------------
-- Leaving
-- ---------------------------------------------------------------------------

-- Whoever leaves drops out; a code they still had to make is drawn at random.
create function private.schlossknacker_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.schlossknacker_games g
                 join public.rooms r on r.id = g.room_id
                 where g.room_id = old.room_id and r.status = 'playing') then
    return null;
  end if;
  delete from private.schlossknacker_locks
  where room_id = old.room_id and player_id = old.user_id;
  update private.schlossknacker_locks
  set code = private.schlossknacker_random(), setter_id = null
  where room_id = old.room_id and setter_id = old.user_id and code is null;
  perform private.schlossknacker_check_codes(old.room_id);
  perform private.schlossknacker_check_done(old.room_id);
  return null;
end $$;

create trigger schlossknacker_player_removed
after delete on public.players
for each row execute function private.schlossknacker_player_removed();

-- A new game table has to be cleared when the host switches games.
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
  delete from public.flunker_games        where room_id = p_room_id;
  delete from public.flunker_fakes        where room_id = p_room_id;
  delete from public.flunker_votes        where room_id = p_room_id;
  delete from public.schlossknacker_games where room_id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table public.schlossknacker_settings enable row level security;
alter table public.schlossknacker_games    enable row level security;
alter table private.schlossknacker_locks   enable row level security;
alter table private.schlossknacker_scores  enable row level security;

revoke all on public.schlossknacker_settings, public.schlossknacker_games
from anon, authenticated;
revoke all on private.schlossknacker_locks, private.schlossknacker_scores
from anon, authenticated;

revoke execute on function
  public.schlossknacker_set_settings(uuid, text),
  public.schlossknacker_start(uuid),
  public.schlossknacker_set_code(uuid, int, int[]),
  public.schlossknacker_fill(uuid, int),
  public.schlossknacker_guess(uuid, int, int, int[]),
  public.schlossknacker_end_round(uuid, int),
  public.schlossknacker_next_round(uuid, int),
  public.schlossknacker_lobby(uuid),
  public.schlossknacker_snapshot(uuid)
from public, anon;

grant execute on function
  public.schlossknacker_set_settings(uuid, text),
  public.schlossknacker_start(uuid),
  public.schlossknacker_set_code(uuid, int, int[]),
  public.schlossknacker_fill(uuid, int),
  public.schlossknacker_guess(uuid, int, int, int[]),
  public.schlossknacker_end_round(uuid, int),
  public.schlossknacker_next_round(uuid, int),
  public.schlossknacker_lobby(uuid),
  public.schlossknacker_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
