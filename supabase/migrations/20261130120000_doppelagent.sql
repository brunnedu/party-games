-- "Doppelagent". Two players, together. Both see the same 25 words, and each has
-- a secret key marking 9 of them green and 3 as assassins. They take turns
-- giving a one-word clue; the other one guesses, judged by the clue-giver's key.
-- Together they have to find all 15 green words in a limited number of turns.
--
-- Secrecy: a player can only read their own key until the game is over.

insert into public.game_types (id, min_players, max_players)
values ('doppelagent', 2, 2);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- The words come from private.decodo_words; only what a room has seen is its own.
create table private.doppelagent_used_words (
  room_id uuid not null references public.rooms (id) on delete cascade,
  word    text not null,
  primary key (room_id, word)
);

-- Chosen in the lobby. Without a row, the standard 9 turns apply.
create table public.doppelagent_settings (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  turns   int not null check (turns in (9, 10, 11))
);

-- Everything in this table is public within the room.
create table public.doppelagent_games (
  room_id    uuid primary key references public.rooms (id) on delete cascade,
  phase      text not null check (phase in (
               'clue', 'guess', 'sudden_death', 'game_over')),
  -- Counts every action that changes the board, against stale and double taps.
  step       int not null default 0,
  player_ids uuid[] not null,
  words      text[] not null,
  turns      int not null,
  turns_left int not null,
  -- Whose clue it is. Empty before the first clue (either may start) and in
  -- sudden death.
  giver      uuid,
  -- One per player, in the order of player_ids: all of the green words on this
  -- player's key are found. In the real game, the player has to say so.
  done       boolean[] not null default '{false,false}',
  -- At the end: { won: boolean, reason }
  outcome    jsonb
);

-- One key per player: 'g' green, 'a' assassin, 'n' bystander, word by word.
create table public.doppelagent_keys (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  key     text[] not null,
  primary key (room_id, user_id)
);

-- One per turn with a clue. A spoken clue has neither word nor number.
create table public.doppelagent_clues (
  room_id uuid not null references public.rooms (id) on delete cascade,
  turn_no int not null,
  giver   uuid not null,
  word    text,
  number  int check (number between 0 and 9),
  primary key (room_id, turn_no),
  check ((word is null) = (number is null))
);

-- Every guess. The board is built from these.
create table public.doppelagent_guesses (
  room_id  uuid not null references public.rooms (id) on delete cascade,
  seq      int not null,
  -- Empty in sudden death.
  turn_no  int,
  user_id  uuid not null,
  -- 1 to 25.
  position int not null check (position between 1 and 25),
  result   text not null check (result in ('g', 'a', 'n')),
  primary key (room_id, seq),
  unique (room_id, user_id, position)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create function private.doppelagent_found(p_room_id uuid, p_position int)
returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.doppelagent_guesses
    where room_id = p_room_id and position = p_position and result = 'g')
$$;

-- A word is still in play until it is found, or both have hit it as a
-- bystander.
create function private.doppelagent_in_play(p_room_id uuid, p_position int)
returns boolean
language sql stable set search_path = '' as $$
  select not private.doppelagent_found(p_room_id, p_position)
    and (select count(*) from public.doppelagent_guesses
         where room_id = p_room_id and position = p_position
           and result = 'n') < 2
$$;

create function private.doppelagent_finish(
  p_room_id uuid, p_won boolean, p_reason text)
returns void
language sql set search_path = '' as $$
  update public.doppelagent_games set
    phase = 'game_over',
    step = step + 1,
    giver = null,
    outcome = jsonb_build_object('won', p_won, 'reason', p_reason)
  where room_id = p_room_id;
  update public.rooms set status = 'finished' where id = p_room_id;
$$;

-- A turn is over: it costs one of the turns. The other player gives the next
-- clue, unless all of their green words are found already.
create function private.doppelagent_end_turn(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game  public.doppelagent_games;
  v_other int;
begin
  select * into v_game from public.doppelagent_games where room_id = p_room_id;
  if v_game.turns_left <= 1 then
    update public.doppelagent_games
    set phase = 'sudden_death', turns_left = 0, giver = null
    where room_id = p_room_id;
    return;
  end if;
  -- The index of the player who did not give this turn's clue.
  v_other := case when v_game.player_ids[1] = v_game.giver then 2 else 1 end;
  update public.doppelagent_games set
    phase = 'clue',
    turns_left = turns_left - 1,
    giver = case when v_game.done[v_other] then v_game.giver
                 else v_game.player_ids[v_other] end
  where room_id = p_room_id;
end $$;

-- Common checks for every in-game action. p_step guards against stale or double
-- taps.
create function private.doppelagent_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.doppelagent_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.doppelagent_games;
begin
  select * into v_game from public.doppelagent_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or v_game.step <> p_step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  if auth.uid() <> all (v_game.player_ids) then
    raise exception 'wrong_role';
  end if;
  return v_game;
end $$;

-- ---------------------------------------------------------------------------
-- Lobby
-- ---------------------------------------------------------------------------

-- Runs with the caller's rights: non-members get the default.
create function public.doppelagent_lobby(p_room_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('turns', coalesce(
    (select turns from public.doppelagent_settings where room_id = p_room_id),
    9))
$$;

create function public.doppelagent_set_turns(p_room_id uuid, p_turns int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'doppelagent' then
    raise exception 'wrong_phase';
  end if;
  if p_turns is null or p_turns not in (9, 10, 11) then
    raise exception 'invalid_action';
  end if;
  insert into public.doppelagent_settings (room_id, turns)
  values (p_room_id, p_turns)
  on conflict (room_id) do update set turns = excluded.turns;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

-- From the lobby, or straight from the end of a game ("play again").
create function public.doppelagent_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room    public.rooms := private.lock_room(p_room_id);
  v_players uuid[];
  v_words   text[];
  v_turns   int;
  v_step    int;
  v_first   text[];
  v_second  text[];
begin
  perform private.require_host(p_room_id);
  if v_room.status not in ('lobby', 'finished')
     or v_room.game_type <> 'doppelagent' then
    raise exception 'wrong_phase';
  end if;
  select array_agg(user_id order by seat_order) into v_players
  from public.players where room_id = p_room_id;
  if cardinality(v_players) <> 2 then
    raise exception 'not_enough_players';
  end if;

  -- The step keeps counting, so that a tap from the last game can't count.
  select coalesce(max(step), -1) + 1 into v_step
  from public.doppelagent_games where room_id = p_room_id;
  delete from public.doppelagent_games   where room_id = p_room_id;
  delete from public.doppelagent_keys    where room_id = p_room_id;
  delete from public.doppelagent_clues   where room_id = p_room_id;
  delete from public.doppelagent_guesses where room_id = p_room_id;

  -- 25 words this room hasn't had yet.
  if (select count(*) from private.decodo_words w
      where not exists (select 1 from private.doppelagent_used_words u
                        where u.room_id = p_room_id and u.word = w.word)) < 25 then
    delete from private.doppelagent_used_words where room_id = p_room_id;
  end if;
  select array_agg(word) into v_words from (
    select w.word from private.decodo_words w
    where not exists (select 1 from private.doppelagent_used_words u
                      where u.room_id = p_room_id and u.word = w.word)
    order by random() limit 25) picked;
  insert into private.doppelagent_used_words (room_id, word)
  select p_room_id, unnest(v_words);

  -- How often each pair (first key, second key) occurs. This gives each key
  -- 9 green words and 3 assassins, 3 words that are green on both, and 15
  -- different green words in all. Shuffled over the board.
  select array_agg(a order by r), array_agg(b order by r)
  into v_first, v_second
  from (
    select a, b, random() as r
    from (values ('g', 'g', 3), ('g', 'a', 1), ('g', 'n', 5),
                 ('a', 'g', 1), ('a', 'a', 1), ('a', 'n', 1),
                 ('n', 'g', 5), ('n', 'a', 1), ('n', 'n', 7)) pair(a, b, n)
    cross join lateral generate_series(1, pair.n)
  ) cards;
  insert into public.doppelagent_keys (room_id, user_id, key)
  values (p_room_id, v_players[1], v_first),
         (p_room_id, v_players[2], v_second);

  v_turns := (public.doppelagent_lobby(p_room_id) ->> 'turns')::int;
  insert into public.doppelagent_games
    (room_id, phase, step, player_ids, words, turns, turns_left)
  values
    (p_room_id, 'clue', v_step, v_players, v_words, v_turns, v_turns);

  update public.rooms set status = 'playing', open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- A typed clue, or (without word and number) one that was said aloud.
create function public.doppelagent_clue(
  p_room_id uuid, p_step int, p_word text default null,
  p_number int default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.doppelagent_games :=
           private.doppelagent_action(p_room_id, p_step, array['clue']);
  v_me   int := array_position(v_game.player_ids, auth.uid());
  v_word text := btrim(p_word);
  v_norm text;
begin
  if (v_game.giver is not null and v_game.giver <> auth.uid())
     or v_game.done[v_me] then
    raise exception 'wrong_role';
  end if;
  if p_word is null then
    if p_number is not null then
      raise exception 'invalid_action';
    end if;
  else
    if p_number is null or p_number not between 0 and 9 then
      raise exception 'doppelagent_no_number';
    end if;
    if char_length(v_word) not between 1 and 30 or v_word ~ '\s' then
      raise exception 'doppelagent_one_word';
    end if;
    -- Only what is obvious: a word in play, a part of one (from 3 letters), or
    -- a clue containing one (from 4 letters, as "Ei" is in far too much).
    v_norm := private.dito_normalize(v_word);
    if exists (
      select 1 from unnest(v_game.words) with ordinality u(w, i)
      cross join lateral (select private.dito_normalize(u.w) as norm) n
      where private.doppelagent_in_play(p_room_id, u.i::int)
        and (n.norm = v_norm
             or (char_length(v_norm) >= 3 and strpos(n.norm, v_norm) > 0)
             or (char_length(n.norm) >= 4 and strpos(v_norm, n.norm) > 0))
    ) then
      raise exception 'doppelagent_word_on_board';
    end if;
  end if;

  insert into public.doppelagent_clues (room_id, turn_no, giver, word, number)
  values (p_room_id, v_game.turns - v_game.turns_left + 1, auth.uid(),
          v_word, p_number);
  update public.doppelagent_games
  set phase = 'guess', step = step + 1, giver = auth.uid()
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- One guess, judged by the other player's key.
create function public.doppelagent_guess(
  p_room_id uuid, p_step int, p_position int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game   public.doppelagent_games := private.doppelagent_action(
             p_room_id, p_step, array['guess', 'sudden_death']);
  v_me     int := array_position(v_game.player_ids, auth.uid());
  v_other  int := 3 - array_position(v_game.player_ids, auth.uid());
  v_sudden boolean := v_game.phase = 'sudden_death';
  v_key    text[];
  v_result text;
begin
  -- In a turn, the clue-giver doesn't guess. In sudden death, whoever still has
  -- words to find on the other key may.
  if (not v_sudden and v_game.giver = auth.uid())
     or (v_sudden and v_game.done[v_other]) then
    raise exception 'wrong_role';
  end if;
  if p_position is null or p_position not between 1 and 25
     or private.doppelagent_found(p_room_id, p_position)
     or exists (select 1 from public.doppelagent_guesses
                where room_id = p_room_id and position = p_position
                  and user_id = auth.uid()) then
    raise exception 'invalid_action';
  end if;

  select key into v_key from public.doppelagent_keys
  where room_id = p_room_id and user_id = v_game.player_ids[v_other];
  v_result := v_key[p_position];
  insert into public.doppelagent_guesses
    (room_id, seq, turn_no, user_id, position, result)
  select p_room_id, coalesce(max(seq), 0) + 1,
         case when not v_sudden
              then v_game.turns - v_game.turns_left + 1 end,
         auth.uid(), p_position, v_result
  from public.doppelagent_guesses where room_id = p_room_id;
  update public.doppelagent_games set step = step + 1
  where room_id = p_room_id;

  if v_result = 'a' then
    perform private.doppelagent_finish(p_room_id, false, 'assassin');
  elsif v_result = 'g' then
    -- A word can be green on both keys, so both flags are checked.
    update public.doppelagent_games g set done = array[
      not exists (
        select 1 from public.doppelagent_keys k
        cross join unnest(k.key) with ordinality u(c, i)
        where k.room_id = p_room_id and k.user_id = g.player_ids[1]
          and u.c = 'g'
          and not private.doppelagent_found(p_room_id, u.i::int)),
      not exists (
        select 1 from public.doppelagent_keys k
        cross join unnest(k.key) with ordinality u(c, i)
        where k.room_id = p_room_id and k.user_id = g.player_ids[2]
          and u.c = 'g'
          and not private.doppelagent_found(p_room_id, u.i::int))]
    where g.room_id = p_room_id
    returning * into v_game;
    if v_game.done[1] and v_game.done[2] then
      perform private.doppelagent_finish(p_room_id, true, 'all_found');
    elsif not v_sudden and v_game.done[v_other] then
      -- Nothing is left to guess from this key, so the turn is over.
      perform private.doppelagent_end_turn(p_room_id);
    end if;
  elsif v_sudden then
    perform private.doppelagent_finish(p_room_id, false, 'sudden_death');
  else
    perform private.doppelagent_end_turn(p_room_id);
  end if;
  perform private.touch(p_room_id);
end $$;

-- The guesser stops, after at least one correct guess.
create function public.doppelagent_stop(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.doppelagent_games :=
           private.doppelagent_action(p_room_id, p_step, array['guess']);
begin
  if v_game.giver = auth.uid() then
    raise exception 'wrong_role';
  end if;
  if not exists (select 1 from public.doppelagent_guesses
                 where room_id = p_room_id and user_id = auth.uid()
                   and turn_no = v_game.turns - v_game.turns_left + 1) then
    raise exception 'doppelagent_guess_first';
  end if;
  update public.doppelagent_games set step = step + 1
  where room_id = p_room_id;
  perform private.doppelagent_end_turn(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The game needs both: if one leaves or is removed, it is over.
create function private.doppelagent_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.rooms
             where id = old.room_id and status = 'playing')
     and exists (select 1 from public.doppelagent_games
                 where room_id = old.room_id
                   and old.user_id = any (player_ids)) then
    perform private.doppelagent_finish(old.room_id, false, 'left');
  end if;
  return null;
end $$;

create trigger doppelagent_player_removed
after delete on public.players
for each row execute function private.doppelagent_player_removed();

-- One consistent view of the game. Runs with the caller's rights, so RLS decides
-- which keys are in it.
create function public.doppelagent_snapshot(p_room_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'game', to_jsonb(g) - 'room_id',
    'keys', (
      select coalesce(jsonb_object_agg(k.user_id, k.key), '{}'::jsonb)
      from public.doppelagent_keys k where k.room_id = g.room_id),
    'clues', (
      select coalesce(jsonb_agg(to_jsonb(c) - 'room_id' order by c.turn_no),
                      '[]'::jsonb)
      from public.doppelagent_clues c where c.room_id = g.room_id),
    'guesses', (
      select coalesce(jsonb_agg(to_jsonb(s) - 'room_id' order by s.seq),
                      '[]'::jsonb)
      from public.doppelagent_guesses s where s.room_id = g.room_id)
  )
  from public.doppelagent_games g
  where g.room_id = p_room_id
$$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table private.doppelagent_used_words enable row level security;
alter table public.doppelagent_settings    enable row level security;
alter table public.doppelagent_games       enable row level security;
alter table public.doppelagent_keys        enable row level security;
alter table public.doppelagent_clues       enable row level security;
alter table public.doppelagent_guesses     enable row level security;

revoke all on
  public.doppelagent_settings, public.doppelagent_games,
  public.doppelagent_keys, public.doppelagent_clues,
  public.doppelagent_guesses
from anon, authenticated;
grant select on
  public.doppelagent_settings, public.doppelagent_games,
  public.doppelagent_keys, public.doppelagent_clues,
  public.doppelagent_guesses
to authenticated;

create policy "members can read the settings" on public.doppelagent_settings
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the game" on public.doppelagent_games
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the clues" on public.doppelagent_clues
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the guesses" on public.doppelagent_guesses
  for select to authenticated using (private.is_member(room_id));

create policy "players read their own key until the end"
  on public.doppelagent_keys
  for select to authenticated using (
    private.is_member(room_id) and (
      user_id = (select auth.uid())
      or exists (select 1 from public.doppelagent_games g
                 where g.room_id = doppelagent_keys.room_id
                   and g.phase = 'game_over')));

revoke execute on function
  public.doppelagent_lobby(uuid),
  public.doppelagent_set_turns(uuid, int),
  public.doppelagent_start(uuid),
  public.doppelagent_clue(uuid, int, text, int),
  public.doppelagent_guess(uuid, int, int),
  public.doppelagent_stop(uuid, int),
  public.doppelagent_snapshot(uuid)
from public, anon;

grant execute on function
  public.doppelagent_lobby(uuid),
  public.doppelagent_set_turns(uuid, int),
  public.doppelagent_start(uuid),
  public.doppelagent_clue(uuid, int, text, int),
  public.doppelagent_guess(uuid, int, int),
  public.doppelagent_stop(uuid, int),
  public.doppelagent_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
