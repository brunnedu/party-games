-- "Gschmackssach". Two players, together. Each round has a topic with 5 things.
-- One player ranks them by their own taste while the other guesses that ranking;
-- the roles alternate over 10 rounds. A thing in exactly the right place gives
-- 2 points, one place off gives 1. The points are shared.
--
-- The topics live in the app. The database only learns their ids: "k..." (to get
-- to know each other), "p..." (personal) or "d..." (date).
--
-- Secrecy: while a round is running, a player can only read their own ranking.
-- Both are published together once both are done.

insert into public.game_types (id, min_players, max_players)
values ('gschmackssach', 2, 2);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Chosen by the host in the lobby. Without a row, only "k" applies.
create table public.gschmackssach_settings (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  sets    text[] not null
);

-- Everything in this table is public within the room.
create table public.gschmackssach_games (
  room_id    uuid primary key references public.rooms (id) on delete cascade,
  -- ranking: both sort. reveal: both look and talk.
  phase      text not null check (phase in ('ranking', 'reveal', 'game_over')),
  -- Counts every new screen, against stale and double taps. Being done doesn't
  -- count, so that it can't void the other player's tap.
  step       int not null default 0,
  player_ids uuid[] not null,
  round      int not null default 1 check (round between 1 and 10),
  -- The topics of this game, shuffled; deck_pos is the one in play. Swapping
  -- moves on too, so no topic comes twice.
  deck       text[] not null,
  deck_pos   int not null default 1,
  -- Whose taste it is this round.
  subject_id uuid not null,
  -- In the order of player_ids: has sorted (ranking) or tapped "Weiter" (reveal).
  ready      boolean[] not null default '{false,false}',
  -- Who swapped the topic that is on screen.
  swapped_by uuid,
  -- The game ended because someone left.
  left_early boolean not null default false
);

-- The secret: this round's rankings, until both are there. A ranking lists the
-- topic's things (0 to 4) from first to last place.
create table public.gschmackssach_picks (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  ranking int[] not null,
  primary key (room_id, user_id)
);

-- The revealed rounds of the running game.
create table public.gschmackssach_rounds (
  room_id    uuid not null references public.rooms (id) on delete cascade,
  round_no   int not null,
  topic_id   text not null,
  subject_id uuid not null,
  ranking    int[] not null,
  guess      int[] not null,
  points     int not null,
  primary key (room_id, round_no)
);

-- Topics a room has seen, across games, so that fresh ones come first.
create table public.gschmackssach_played (
  room_id  uuid not null references public.rooms (id) on delete cascade,
  topic_id text not null,
  primary key (room_id, topic_id)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create function private.gschmackssach_sets(p_room_id uuid) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(
    (select sets from public.gschmackssach_settings where room_id = p_room_id),
    '{k}')
$$;

-- Common checks for every in-game action. p_step guards against stale or double
-- taps.
create function private.gschmackssach_action(
  p_room_id uuid, p_step int, p_phase text)
returns public.gschmackssach_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.gschmackssach_games;
begin
  select * into v_game from public.gschmackssach_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or p_step is distinct from v_game.step
     or v_game.phase <> p_phase then
    raise exception 'wrong_phase';
  end if;
  if auth.uid() <> all (v_game.player_ids) then
    raise exception 'wrong_role';
  end if;
  return v_game;
end $$;

create function private.gschmackssach_points(p_ranking int[], p_guess int[])
returns int
language sql immutable set search_path = '' as $$
  select sum(case abs(r.place - array_position(p_guess, r.thing))
               when 0 then 2 when 1 then 1 else 0 end)::int
  from unnest(p_ranking) with ordinality r(thing, place)
$$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

create function public.gschmackssach_set_sets(p_room_id uuid, p_sets text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'gschmackssach' then
    raise exception 'wrong_phase';
  end if;
  -- 1 to 3 of the known sets, each once.
  if coalesce(cardinality(p_sets), 0) = 0
     or (select count(distinct s) from unnest(p_sets) s
         where s in ('k', 'p', 'd')) <> cardinality(p_sets) then
    raise exception 'invalid_action';
  end if;
  insert into public.gschmackssach_settings (room_id, sets)
  values (p_room_id, p_sets)
  on conflict (room_id) do update set sets = excluded.sets;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

-- From the lobby, or straight from the end of a game ("play again"). p_deck is
-- the app's shuffled list of topic ids from the chosen sets.
create function public.gschmackssach_start(p_room_id uuid, p_deck text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room    public.rooms := private.lock_room(p_room_id);
  v_sets    text[] := private.gschmackssach_sets(p_room_id);
  v_players uuid[];
  v_step    int;
begin
  perform private.require_host(p_room_id);
  if v_room.status not in ('lobby', 'finished')
     or v_room.game_type <> 'gschmackssach' then
    raise exception 'wrong_phase';
  end if;
  -- Drawn, so it is open who is first.
  select array_agg(user_id order by random()) into v_players
  from public.players where room_id = p_room_id;
  if cardinality(v_players) is distinct from 2 then
    raise exception 'not_enough_players';
  end if;
  -- At least one topic per round, none twice, all from the chosen sets.
  if coalesce(cardinality(p_deck), 0) not between 10 and 500
     or (select count(distinct t) from unnest(p_deck) t
         where t ~ '^[kpd][0-9]{1,3}$' and left(t, 1) = any (v_sets))
        <> cardinality(p_deck) then
    raise exception 'invalid_action';
  end if;

  -- The step keeps counting, so that a tap from the last game can't count.
  select coalesce(max(step), -1) + 1 into v_step
  from public.gschmackssach_games where room_id = p_room_id;
  delete from public.gschmackssach_games  where room_id = p_room_id;
  delete from public.gschmackssach_picks  where room_id = p_room_id;
  delete from public.gschmackssach_rounds where room_id = p_room_id;

  insert into public.gschmackssach_games
    (room_id, phase, step, player_ids, deck, subject_id)
  values (p_room_id, 'ranking', v_step, v_players, p_deck, v_players[1]);

  update public.rooms set status = 'playing', open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Another topic, for as long as nobody is done. There must be enough left for
-- the rounds still to come.
create function public.gschmackssach_swap(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gschmackssach_games :=
           private.gschmackssach_action(p_room_id, p_step, 'ranking');
begin
  if v_game.ready[1] or v_game.ready[2]
     or cardinality(v_game.deck) - v_game.deck_pos <= 10 - v_game.round then
    raise exception 'wrong_phase';
  end if;
  insert into public.gschmackssach_played (room_id, topic_id)
  values (p_room_id, v_game.deck[v_game.deck_pos])
  on conflict do nothing;
  update public.gschmackssach_games set
    step = step + 1,
    deck_pos = deck_pos + 1,
    swapped_by = auth.uid()
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- "Fertig". p_ranking lists the things 0 to 4 from first to last place: the own
-- taste for the subject, the guess for the other one. It can't be changed.
create function public.gschmackssach_rank(
  p_room_id uuid, p_step int, p_ranking int[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game    public.gschmackssach_games :=
              private.gschmackssach_action(p_room_id, p_step, 'ranking');
  v_me      int := array_position(v_game.player_ids, auth.uid());
  v_ranking int[];
  v_guess   int[];
begin
  if v_game.ready[v_me] then
    raise exception 'wrong_phase';
  end if;
  -- 5 entries that are 5 different things.
  if cardinality(p_ranking) is distinct from 5
     or (select count(distinct x) from unnest(p_ranking) x
         where x between 0 and 4) <> 5 then
    raise exception 'invalid_action';
  end if;
  insert into public.gschmackssach_picks (room_id, user_id, ranking)
  values (p_room_id, auth.uid(), p_ranking);
  v_game.ready[v_me] := true;

  if not (v_game.ready[1] and v_game.ready[2]) then
    update public.gschmackssach_games set ready = v_game.ready
    where room_id = p_room_id;
  else
    select ranking into v_ranking from public.gschmackssach_picks
    where room_id = p_room_id and user_id = v_game.subject_id;
    select ranking into v_guess from public.gschmackssach_picks
    where room_id = p_room_id and user_id <> v_game.subject_id;
    insert into public.gschmackssach_rounds
      (room_id, round_no, topic_id, subject_id, ranking, guess, points)
    values (p_room_id, v_game.round, v_game.deck[v_game.deck_pos],
            v_game.subject_id, v_ranking, v_guess,
            private.gschmackssach_points(v_ranking, v_guess));
    insert into public.gschmackssach_played (room_id, topic_id)
    values (p_room_id, v_game.deck[v_game.deck_pos])
    on conflict do nothing;
    delete from public.gschmackssach_picks where room_id = p_room_id;
    update public.gschmackssach_games set
      phase = 'reveal',
      step = step + 1,
      ready = '{false,false}',
      swapped_by = null
    where room_id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- "Weiter" on the reveal. Once both have tapped it, the next round starts, or
-- after the 10th the game is over.
create function public.gschmackssach_next(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gschmackssach_games :=
           private.gschmackssach_action(p_room_id, p_step, 'reveal');
  v_me   int := array_position(v_game.player_ids, auth.uid());
begin
  if v_game.ready[v_me] then
    raise exception 'wrong_phase';
  end if;
  v_game.ready[v_me] := true;

  if not (v_game.ready[1] and v_game.ready[2]) then
    update public.gschmackssach_games set ready = v_game.ready
    where room_id = p_room_id;
  elsif v_game.round = 10 then
    update public.gschmackssach_games set
      phase = 'game_over', step = step + 1, ready = '{false,false}'
    where room_id = p_room_id;
    update public.rooms set status = 'finished' where id = p_room_id;
  else
    update public.gschmackssach_games set
      phase = 'ranking',
      step = step + 1,
      round = round + 1,
      deck_pos = deck_pos + 1,
      subject_id = case when subject_id = player_ids[1]
                        then player_ids[2] else player_ids[1] end,
      ready = '{false,false}'
    where room_id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- The game needs both: if one leaves or is removed, it is over.
create function private.gschmackssach_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.rooms
             where id = old.room_id and status = 'playing')
     and exists (select 1 from public.gschmackssach_games
                 where room_id = old.room_id
                   and old.user_id = any (player_ids)) then
    delete from public.gschmackssach_picks where room_id = old.room_id;
    update public.gschmackssach_games set
      phase = 'game_over', step = step + 1, ready = '{false,false}',
      left_early = true
    where room_id = old.room_id;
    update public.rooms set status = 'finished' where id = old.room_id;
  end if;
  return null;
end $$;

create trigger gschmackssach_player_removed
after delete on public.players
for each row execute function private.gschmackssach_player_removed();

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create function public.gschmackssach_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object(
    'sets', to_jsonb(private.gschmackssach_sets(p_room_id)),
    'played', (select coalesce(jsonb_agg(topic_id), '[]')
               from public.gschmackssach_played where room_id = p_room_id));
end $$;

-- One consistent view of the game. Runs with the caller's rights, so RLS decides
-- which ranking is in it: only the own one.
create function public.gschmackssach_snapshot(p_room_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'game', to_jsonb(g) - array['room_id', 'deck', 'deck_pos'],
    'topic_id', g.deck[g.deck_pos],
    'can_swap', cardinality(g.deck) - g.deck_pos > 10 - g.round,
    'own_ranking', (select p.ranking from public.gschmackssach_picks p
                    where p.room_id = g.room_id and p.user_id = auth.uid()),
    'rounds', (
      select coalesce(jsonb_agg(to_jsonb(r) - 'room_id' order by r.round_no),
                      '[]'::jsonb)
      from public.gschmackssach_rounds r where r.room_id = g.room_id)
  )
  from public.gschmackssach_games g
  where g.room_id = p_room_id
$$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table public.gschmackssach_settings enable row level security;
alter table public.gschmackssach_games    enable row level security;
alter table public.gschmackssach_picks    enable row level security;
alter table public.gschmackssach_rounds   enable row level security;
alter table public.gschmackssach_played   enable row level security;

revoke all on
  public.gschmackssach_settings, public.gschmackssach_games,
  public.gschmackssach_picks, public.gschmackssach_rounds,
  public.gschmackssach_played
from anon, authenticated;
grant select on
  public.gschmackssach_settings, public.gschmackssach_games,
  public.gschmackssach_picks, public.gschmackssach_rounds,
  public.gschmackssach_played
to authenticated;

create policy "members can read settings" on public.gschmackssach_settings
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the game" on public.gschmackssach_games
  for select to authenticated using (private.is_member(room_id));
create policy "players read only their own ranking" on public.gschmackssach_picks
  for select to authenticated
  using (user_id = (select auth.uid()) and private.is_member(room_id));
create policy "members can read the revealed rounds" on public.gschmackssach_rounds
  for select to authenticated using (private.is_member(room_id));
create policy "members can read seen topics" on public.gschmackssach_played
  for select to authenticated using (private.is_member(room_id));

revoke execute on function
  public.gschmackssach_set_sets(uuid, text[]),
  public.gschmackssach_start(uuid, text[]),
  public.gschmackssach_swap(uuid, int),
  public.gschmackssach_rank(uuid, int, int[]),
  public.gschmackssach_next(uuid, int),
  public.gschmackssach_lobby(uuid),
  public.gschmackssach_snapshot(uuid)
from public, anon;

grant execute on function
  public.gschmackssach_set_sets(uuid, text[]),
  public.gschmackssach_start(uuid, text[]),
  public.gschmackssach_swap(uuid, int),
  public.gschmackssach_rank(uuid, int, int[]),
  public.gschmackssach_next(uuid, int),
  public.gschmackssach_lobby(uuid),
  public.gschmackssach_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
