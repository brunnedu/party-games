-- "Gspängschtli". Two players against each other on a 6x6 board. Each has 4 good
-- and 4 bad ghosts, and only the owner knows which is which. They take turns
-- moving one ghost one square. A player wins by capturing the other's 4 good
-- ghosts, by getting the other to capture their own 4 bad ones, or by taking a
-- good ghost out through one of the 2 far corners.
--
-- Squares are numbered 0 to 35, row by row, as the first player sees the board.
-- The second player's app turns it around (35 - square). The first player's
-- exits are 0 and 5, the second player's 30 and 35.
--
-- Secrecy: a player can only read the kinds of their own ghosts until the game
-- is over. Of a captured ghost, both learn the kind.

insert into public.game_types (id, min_players, max_players)
values ('gspaengschtli', 2, 2);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Everything in this table is public within the room. Arrays are in the order of
-- player_ids.
create table public.gspaengschtli_games (
  room_id    uuid primary key references public.rooms (id) on delete cascade,
  phase      text not null check (phase in ('setup', 'play', 'game_over')),
  -- Counts the moves, against stale and double taps. Getting ready and offering
  -- a draw don't count, so that they can't void the other player's tap.
  step       int not null default 0,
  player_ids uuid[] not null,
  ready      boolean[] not null default '{false,false}',
  -- Whose turn it is. Empty during the setup and at the end.
  turn       uuid,
  -- How many good and bad ghosts each player has captured.
  took_good  int[] not null default '{0,0}',
  took_bad   int[] not null default '{0,0}',
  -- { by, from, to, captured: 'good' | 'bad' | null }. "to" is null when the
  -- ghost left the board through an exit.
  last_move  jsonb,
  -- Who is offering a draw.
  draw_offer uuid,
  -- At the end: { winner: user id or null, reason }
  outcome    jsonb
);

-- Where the ghosts are. Captured ones and the one that got out are removed.
create table public.gspaengschtli_pieces (
  room_id  uuid not null references public.rooms (id) on delete cascade,
  -- Given by start square, so it says nothing about the kind.
  piece_id int not null,
  owner    uuid not null,
  square   int not null check (square between 0 and 35),
  primary key (room_id, piece_id),
  unique (room_id, square)
);

-- The secret: written when a player is ready.
create table public.gspaengschtli_kinds (
  room_id  uuid not null references public.rooms (id) on delete cascade,
  piece_id int not null,
  owner    uuid not null,
  good     boolean not null,
  primary key (room_id, piece_id)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create function private.gspaengschtli_finish(
  p_room_id uuid, p_winner uuid, p_reason text)
returns void
language sql set search_path = '' as $$
  update public.gspaengschtli_games set
    phase = 'game_over',
    step = step + 1,
    turn = null,
    draw_offer = null,
    outcome = jsonb_build_object('winner', p_winner, 'reason', p_reason)
  where room_id = p_room_id;
  update public.rooms set status = 'finished' where id = p_room_id;
$$;

-- Common checks for every in-game action. p_step guards against stale or double
-- taps.
create function private.gspaengschtli_action(
  p_room_id uuid, p_step int, p_phase text)
returns public.gspaengschtli_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.gspaengschtli_games;
begin
  select * into v_game from public.gspaengschtli_games where room_id = p_room_id;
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

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

-- From the lobby, or straight from the end of a game ("play again").
create function public.gspaengschtli_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room    public.rooms := private.lock_room(p_room_id);
  v_players uuid[];
  v_step    int;
begin
  perform private.require_host(p_room_id);
  if v_room.status not in ('lobby', 'finished')
     or v_room.game_type <> 'gspaengschtli' then
    raise exception 'wrong_phase';
  end if;
  select array_agg(user_id order by seat_order) into v_players
  from public.players where room_id = p_room_id;
  if cardinality(v_players) is distinct from 2 then
    raise exception 'not_enough_players';
  end if;

  -- The step keeps counting, so that a tap from the last game can't count.
  select coalesce(max(step), -1) + 1 into v_step
  from public.gspaengschtli_games where room_id = p_room_id;
  delete from public.gspaengschtli_games  where room_id = p_room_id;
  delete from public.gspaengschtli_pieces where room_id = p_room_id;
  delete from public.gspaengschtli_kinds  where room_id = p_room_id;

  insert into public.gspaengschtli_games (room_id, phase, step, player_ids)
  values (p_room_id, 'setup', v_step, v_players);

  -- The middle 4 squares of each player's 2 back rows.
  insert into public.gspaengschtli_pieces (room_id, piece_id, owner, square)
  select p_room_id, n, v_players[1], s
  from unnest(array[25, 26, 27, 28, 31, 32, 33, 34])
       with ordinality u(s, n)
  union all
  select p_room_id, 8 + n, v_players[2], 35 - s
  from unnest(array[25, 26, 27, 28, 31, 32, 33, 34])
       with ordinality u(s, n);

  update public.rooms set status = 'playing', open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- A player's secret setup: the 4 squares with the good ghosts. Once both are
-- ready, it is drawn who starts.
create function public.gspaengschtli_ready(
  p_room_id uuid, p_step int, p_good int[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gspaengschtli_games :=
           private.gspaengschtli_action(p_room_id, p_step, 'setup');
  v_me   int := array_position(v_game.player_ids, auth.uid());
begin
  if v_game.ready[v_me] then
    raise exception 'wrong_phase';
  end if;
  -- 4 entries that hit 4 own ghosts: no square twice, none of the other's.
  if cardinality(p_good) is distinct from 4
     or (select count(*) from public.gspaengschtli_pieces
         where room_id = p_room_id and owner = auth.uid()
           and square = any (p_good)) <> 4 then
    raise exception 'invalid_action';
  end if;

  insert into public.gspaengschtli_kinds (room_id, piece_id, owner, good)
  select room_id, piece_id, owner, square = any (p_good)
  from public.gspaengschtli_pieces
  where room_id = p_room_id and owner = auth.uid();
  v_game.ready[v_me] := true;

  if v_game.ready[1] and v_game.ready[2] then
    update public.gspaengschtli_games set
      ready = v_game.ready,
      phase = 'play',
      step = step + 1,
      turn = player_ids[1 + floor(random() * 2)::int]
    where room_id = p_room_id;
  else
    update public.gspaengschtli_games set ready = v_game.ready
    where room_id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- To change the setup, for as long as the other one isn't ready.
create function public.gspaengschtli_unready(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gspaengschtli_games :=
           private.gspaengschtli_action(p_room_id, p_step, 'setup');
  v_me   int := array_position(v_game.player_ids, auth.uid());
begin
  if not v_game.ready[v_me] then
    raise exception 'wrong_phase';
  end if;
  delete from public.gspaengschtli_kinds
  where room_id = p_room_id and owner = auth.uid();
  v_game.ready[v_me] := false;
  update public.gspaengschtli_games set ready = v_game.ready
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- One ghost, one square, not diagonally. Moving onto the other's ghost captures
-- it.
create function public.gspaengschtli_move(
  p_room_id uuid, p_step int, p_from int, p_to int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game   public.gspaengschtli_games :=
             private.gspaengschtli_action(p_room_id, p_step, 'play');
  v_me     int := array_position(v_game.player_ids, auth.uid());
  v_other  uuid;
  v_piece  int;
  v_target public.gspaengschtli_pieces;
  v_good   boolean;
begin
  v_other := v_game.player_ids[3 - v_me];
  if v_game.turn <> auth.uid() then
    raise exception 'wrong_role';
  end if;
  select piece_id into v_piece from public.gspaengschtli_pieces
  where room_id = p_room_id and owner = auth.uid() and square = p_from;
  if v_piece is null or p_to is null or p_to not between 0 and 35
     or abs(p_from / 6 - p_to / 6) + abs(p_from % 6 - p_to % 6) <> 1 then
    raise exception 'invalid_action';
  end if;

  select * into v_target from public.gspaengschtli_pieces
  where room_id = p_room_id and square = p_to;
  if v_target.owner = auth.uid() then
    raise exception 'invalid_action';
  end if;
  if v_target.piece_id is not null then
    select good into v_good from public.gspaengschtli_kinds
    where room_id = p_room_id and piece_id = v_target.piece_id;
    delete from public.gspaengschtli_pieces
    where room_id = p_room_id and piece_id = v_target.piece_id;
    if v_good then
      v_game.took_good[v_me] := v_game.took_good[v_me] + 1;
    else
      v_game.took_bad[v_me] := v_game.took_bad[v_me] + 1;
    end if;
  end if;
  update public.gspaengschtli_pieces set square = p_to
  where room_id = p_room_id and piece_id = v_piece;

  update public.gspaengschtli_games set
    step = step + 1,
    turn = v_other,
    took_good = v_game.took_good,
    took_bad = v_game.took_bad,
    last_move = jsonb_build_object(
      'by', auth.uid(), 'from', p_from, 'to', p_to,
      'captured', case when v_good then 'good'
                       when not v_good then 'bad' end),
    -- Moving on instead of answering declines the other's offer.
    draw_offer = case when draw_offer = auth.uid() then draw_offer end
  where room_id = p_room_id;

  if v_game.took_good[v_me] = 4 then
    perform private.gspaengschtli_finish(p_room_id, auth.uid(), 'good_captured');
  elsif v_game.took_bad[v_me] = 4 then
    perform private.gspaengschtli_finish(p_room_id, v_other, 'bad_captured');
  end if;
  perform private.touch(p_room_id);
end $$;

-- A good ghost that is on one of the far corners at the start of a turn can
-- leave the board, which takes the turn and wins.
create function public.gspaengschtli_escape(
  p_room_id uuid, p_step int, p_from int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game  public.gspaengschtli_games :=
            private.gspaengschtli_action(p_room_id, p_step, 'play');
  v_me    int := array_position(v_game.player_ids, auth.uid());
  v_piece int;
begin
  if v_game.turn <> auth.uid() then
    raise exception 'wrong_role';
  end if;
  select p.piece_id into v_piece
  from public.gspaengschtli_pieces p
  join public.gspaengschtli_kinds k
    on k.room_id = p.room_id and k.piece_id = p.piece_id
  where p.room_id = p_room_id and p.owner = auth.uid() and p.square = p_from
    and k.good;
  if v_piece is null
     or p_from <> all (case v_me when 1 then array[0, 5]
                                 else array[30, 35] end) then
    raise exception 'invalid_action';
  end if;

  delete from public.gspaengschtli_pieces
  where room_id = p_room_id and piece_id = v_piece;
  update public.gspaengschtli_games set
    last_move = jsonb_build_object(
      'by', auth.uid(), 'from', p_from, 'to', null, 'captured', null)
  where room_id = p_room_id;
  perform private.gspaengschtli_finish(p_room_id, auth.uid(), 'escaped');
  perform private.touch(p_room_id);
end $$;

-- Either player can offer a draw at any time while playing. If the other one
-- offered already, this accepts.
create function public.gspaengschtli_offer_draw(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gspaengschtli_games :=
           private.gspaengschtli_action(p_room_id, p_step, 'play');
begin
  if v_game.draw_offer <> auth.uid() then
    perform private.gspaengschtli_finish(p_room_id, null, 'draw');
  else
    update public.gspaengschtli_games set draw_offer = auth.uid()
    where room_id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- Accepts the other's offer.
create function public.gspaengschtli_accept_draw(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gspaengschtli_games :=
           private.gspaengschtli_action(p_room_id, p_step, 'play');
begin
  if v_game.draw_offer is null or v_game.draw_offer = auth.uid() then
    raise exception 'wrong_phase';
  end if;
  perform private.gspaengschtli_finish(p_room_id, null, 'draw');
  perform private.touch(p_room_id);
end $$;

-- Declines the other's offer, or takes back the own one.
create function public.gspaengschtli_clear_draw(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.gspaengschtli_games :=
           private.gspaengschtli_action(p_room_id, p_step, 'play');
begin
  update public.gspaengschtli_games set draw_offer = null
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- The game needs both: if one leaves or is removed, it is over.
create function private.gspaengschtli_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.rooms
             where id = old.room_id and status = 'playing')
     and exists (select 1 from public.gspaengschtli_games
                 where room_id = old.room_id
                   and old.user_id = any (player_ids)) then
    perform private.gspaengschtli_finish(old.room_id, null, 'left');
  end if;
  return null;
end $$;

create trigger gspaengschtli_player_removed
after delete on public.players
for each row execute function private.gspaengschtli_player_removed();

-- One consistent view of the game. Runs with the caller's rights, so RLS decides
-- which kinds are in it.
create function public.gspaengschtli_snapshot(p_room_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'game', to_jsonb(g) - 'room_id',
    'pieces', (
      select coalesce(jsonb_agg(to_jsonb(p) - 'room_id' order by p.piece_id),
                      '[]'::jsonb)
      from public.gspaengschtli_pieces p where p.room_id = g.room_id),
    'kinds', (
      select coalesce(jsonb_object_agg(
               k.piece_id, case when k.good then 'good' else 'bad' end),
             '{}'::jsonb)
      from public.gspaengschtli_kinds k where k.room_id = g.room_id)
  )
  from public.gspaengschtli_games g
  where g.room_id = p_room_id
$$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table public.gspaengschtli_games  enable row level security;
alter table public.gspaengschtli_pieces enable row level security;
alter table public.gspaengschtli_kinds  enable row level security;

revoke all on
  public.gspaengschtli_games, public.gspaengschtli_pieces,
  public.gspaengschtli_kinds
from anon, authenticated;
grant select on
  public.gspaengschtli_games, public.gspaengschtli_pieces,
  public.gspaengschtli_kinds
to authenticated;

create policy "members can read the game" on public.gspaengschtli_games
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the pieces" on public.gspaengschtli_pieces
  for select to authenticated using (private.is_member(room_id));

create policy "players read only their own kinds until the end"
  on public.gspaengschtli_kinds
  for select to authenticated using (
    private.is_member(room_id) and (
      owner = (select auth.uid())
      or exists (select 1 from public.gspaengschtli_games g
                 where g.room_id = gspaengschtli_kinds.room_id
                   and g.phase = 'game_over')));

revoke execute on function
  public.gspaengschtli_start(uuid),
  public.gspaengschtli_ready(uuid, int, int[]),
  public.gspaengschtli_unready(uuid, int),
  public.gspaengschtli_move(uuid, int, int, int),
  public.gspaengschtli_escape(uuid, int, int),
  public.gspaengschtli_offer_draw(uuid, int),
  public.gspaengschtli_accept_draw(uuid, int),
  public.gspaengschtli_clear_draw(uuid, int),
  public.gspaengschtli_snapshot(uuid)
from public, anon;

grant execute on function
  public.gspaengschtli_start(uuid),
  public.gspaengschtli_ready(uuid, int, int[]),
  public.gspaengschtli_unready(uuid, int),
  public.gspaengschtli_move(uuid, int, int, int),
  public.gspaengschtli_escape(uuid, int, int),
  public.gspaengschtli_offer_draw(uuid, int),
  public.gspaengschtli_accept_draw(uuid, int),
  public.gspaengschtli_clear_draw(uuid, int),
  public.gspaengschtli_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
