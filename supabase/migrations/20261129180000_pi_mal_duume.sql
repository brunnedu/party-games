-- "Pi mal Duume". Everyone guesses a number, the guesses are lined up, and then
-- everyone bets on the one that comes closest without going over. Payouts rise
-- from the middle of the line outwards.
--
-- Secrecy: the answers are in the private schema until a question is resolved,
-- and a guess can only be read by its owner until all guesses are on the board.
-- Bets are public while they are placed.

insert into public.game_types (id, min_players, max_players)
values ('pi-mal-duume', 3, 10);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Filled by the questions migration.
create table private.pimal_questions (
  id       int primary key,
  question text not null,
  unit     text not null,
  answer   numeric not null check (answer >= 0),
  -- Shown with the answer, for example how a number was counted.
  note     text,
  source   text not null
);

-- Questions a room has seen, across games.
create table private.pimal_used (
  room_id     uuid not null references public.rooms (id) on delete cascade,
  question_id int not null,
  primary key (room_id, question_id)
);

-- Chosen by the host; kept across games in a room.
create table public.pimal_settings (
  room_id   uuid primary key references public.rooms (id) on delete cascade,
  questions int not null default 7 check (questions in (5, 7, 10))
);

-- Everything in this table is public within the room.
create table public.pimal_games (
  room_id          uuid primary key references public.rooms (id) on delete cascade,
  phase            text not null check (phase in (
                     'guessing', 'betting', 'result', 'game_over')),
  -- Counts every new screen, against stale and double taps.
  step             int not null default 0,
  questions_total  int not null,
  -- Resolved questions that count.
  questions_done   int not null default 0,
  question_id      int,
  question         text,
  unit             text,
  -- When guessing or betting began, for the timer that only warns.
  phase_started_at timestamptz not null default now(),
  -- Who has guessed, or finished betting.
  done_ids         uuid[] not null default '{}',
  -- The guesses in rising order, from betting on:
  -- [{ value, odds, authors: [{ id, name }] }]. Bets count them from 1;
  -- 0 is "all guesses too high".
  slots            jsonb not null default '[]',
  -- Filled in when resolved:
  -- { answer, note, source, winner, gains: { player: { bonus, bets } } }
  result           jsonb
);

-- This question's guesses.
create table public.pimal_guesses (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  value     numeric not null check (value >= 0 and value <= 1000000000000000),
  primary key (room_id, player_id)
);

-- This question's bets. Everyone has two chips. Each is worth 1 and always
-- comes back; "extra" points from the owner's score can ride on it.
create table public.pimal_bets (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  chip      int not null check (chip in (1, 2)),
  slot      int not null check (slot between 0 and 10),
  extra     bigint not null default 0 check (extra >= 0),
  primary key (room_id, player_id, chip)
);

create table public.pimal_scores (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  score     bigint not null default 0,
  primary key (room_id, player_id)
);

-- The questions of this game that count.
create table public.pimal_history (
  room_id     uuid not null references public.rooms (id) on delete cascade,
  question_no int not null,
  question    text not null,
  unit        text not null,
  answer      numeric not null,
  note        text,
  source      text not null,
  primary key (room_id, question_no)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create function private.pimal_total(p_room_id uuid) returns int
language sql stable set search_path = '' as $$
  select coalesce(
    (select questions from public.pimal_settings where room_id = p_room_id), 7)
$$;

-- Common checks for every in-game action. p_step guards against stale or double
-- clicks.
create function private.pimal_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.pimal_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.pimal_games;
begin
  select * into v_game from public.pimal_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or v_game.step <> p_step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  return v_game;
end $$;

create function private.pimal_new_question(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_question private.pimal_questions;
begin
  select * into v_question from private.pimal_questions q
  where not exists (select 1 from private.pimal_used u
                    where u.room_id = p_room_id and u.question_id = q.id)
  order by random() limit 1;
  if not found then
    delete from private.pimal_used where room_id = p_room_id;
    select * into v_question from private.pimal_questions
    order by random() limit 1;
  end if;
  insert into private.pimal_used (room_id, question_id)
  values (p_room_id, v_question.id);

  delete from public.pimal_guesses where room_id = p_room_id;
  delete from public.pimal_bets where room_id = p_room_id;
  update public.pimal_games set
    phase = 'guessing',
    step = step + 1,
    question_id = v_question.id,
    question = v_question.question,
    unit = v_question.unit,
    phase_started_at = now(),
    done_ids = '{}',
    slots = '[]',
    result = null
  where room_id = p_room_id;
  update public.rooms set open_to_join = false where id = p_room_id;
end $$;

-- Lines up the guesses and opens the betting.
create function private.pimal_open_betting(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_slots jsonb;
begin
  with grouped as (
    select g.value,
           jsonb_agg(jsonb_build_object('id', p.user_id, 'name', p.name)
                     order by p.seat_order) as authors
    from public.pimal_guesses g
    join public.players p
      on p.room_id = g.room_id and p.user_id = g.player_id
    where g.room_id = p_room_id
    group by g.value
  ), numbered as (
    select value, authors,
           (row_number() over (order by value))::int - 1 as i,
           (count(*) over ())::int as n
    from grouped
  )
  -- 2 to 1 in the middle, one more for each step outwards, at most 5. With an
  -- even number of guesses the middle stays empty.
  select coalesce(jsonb_agg(jsonb_build_object(
           'value', value,
           'odds', least(2 + (abs(2 * i - (n - 1)) + 1) / 2, 5),
           'authors', authors) order by value), '[]')
  into v_slots
  from numbered;

  update public.pimal_games set
    phase = 'betting',
    step = step + 1,
    phase_started_at = now(),
    done_ids = '{}',
    slots = v_slots
  where room_id = p_room_id;
end $$;

-- Pays out and shows the answer.
create function private.pimal_resolve(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game     public.pimal_games;
  v_question private.pimal_questions;
  v_winner   int;
  v_odds     int;
  v_gains    jsonb;
begin
  select * into v_game from public.pimal_games where room_id = p_room_id;
  select * into v_question from private.pimal_questions
  where id = v_game.question_id;

  -- The highest guess that isn't above the answer. The slots are in order.
  select coalesce(max(i), 0)::int into v_winner
  from jsonb_array_elements(v_game.slots) with ordinality s(slot, i)
  where (slot ->> 'value')::numeric <= v_question.answer;
  v_odds := case when v_winner = 0 then 6
                 else (v_game.slots -> (v_winner - 1) ->> 'odds')::int end;

  with won as (
    -- 3 points for whoever wrote the winning guess.
    select (a ->> 'id')::uuid as player_id, 3::bigint as bonus, 0::bigint as bets
    from jsonb_array_elements(
           coalesce(v_game.slots -> (v_winner - 1) -> 'authors', '[]')) a
    where v_winner > 0
    union all
    -- A winning chip pays its whole stake times the odds. A losing chip loses
    -- only the points riding on it.
    select b.player_id, 0,
           case when b.slot = v_winner then (1 + b.extra) * v_odds
                else -b.extra end
    from public.pimal_bets b
    where b.room_id = p_room_id
  ), totals as (
    select w.player_id, sum(w.bonus)::bigint as bonus, sum(w.bets)::bigint as bets
    from won w
    -- Someone who has left gets nothing.
    join public.players p
      on p.room_id = p_room_id and p.user_id = w.player_id
    group by w.player_id
  )
  select coalesce(jsonb_object_agg(
           player_id, jsonb_build_object('bonus', bonus, 'bets', bets)), '{}')
  into v_gains
  from totals;

  insert into public.pimal_scores as s (room_id, player_id, score)
  select p_room_id, e.key::uuid,
         (e.value ->> 'bonus')::bigint + (e.value ->> 'bets')::bigint
  from jsonb_each(v_gains) e
  on conflict (room_id, player_id) do update
  set score = s.score + excluded.score;

  insert into public.pimal_history
    (room_id, question_no, question, unit, answer, note, source)
  values
    (p_room_id, v_game.questions_done + 1, v_question.question,
     v_question.unit, v_question.answer, v_question.note, v_question.source);

  update public.pimal_games set
    phase = 'result',
    step = step + 1,
    questions_done = questions_done + 1,
    done_ids = '{}',
    result = jsonb_build_object(
      'answer', v_question.answer,
      'note', v_question.note,
      'source', v_question.source,
      'winner', v_winner,
      'gains', v_gains)
  where room_id = p_room_id;
  update public.rooms set open_to_join = true where id = p_room_id;
end $$;

-- Moves on once nobody is missing.
create function private.pimal_check_done(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game public.pimal_games;
begin
  select * into v_game from public.pimal_games where room_id = p_room_id;
  if v_game.phase not in ('guessing', 'betting')
     or exists (select 1 from public.players p
                where p.room_id = p_room_id
                  and p.user_id <> all (v_game.done_ids)) then
    return;
  end if;
  if v_game.phase = 'guessing' then
    perform private.pimal_open_betting(p_room_id);
  else
    perform private.pimal_resolve(p_room_id);
  end if;
end $$;

create function private.pimal_end(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.pimal_guesses where room_id = p_room_id;
  delete from public.pimal_bets where room_id = p_room_id;
  update public.pimal_games
  set phase = 'game_over', step = step + 1
  where room_id = p_room_id;
  update public.rooms set status = 'finished', open_to_join = false
  where id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

create function public.pimal_set_settings(p_room_id uuid, p_questions int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'pi-mal-duume' then
    raise exception 'wrong_phase';
  end if;
  if p_questions is null or p_questions not in (5, 7, 10) then
    raise exception 'invalid_action';
  end if;
  insert into public.pimal_settings (room_id, questions)
  values (p_room_id, p_questions)
  on conflict (room_id) do update set questions = excluded.questions;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

create function public.pimal_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_step int;
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'pi-mal-duume' then
    raise exception 'wrong_phase';
  end if;
  if (select count(*) from public.players where room_id = p_room_id) < 3 then
    raise exception 'not_enough_players';
  end if;

  -- Counting on keeps taps from an earlier game outdated.
  select step into v_step from public.pimal_games where room_id = p_room_id;
  delete from public.pimal_games   where room_id = p_room_id;
  delete from public.pimal_scores  where room_id = p_room_id;
  delete from public.pimal_history where room_id = p_room_id;
  insert into public.pimal_games (room_id, phase, step, questions_total)
  values (p_room_id, 'guessing', coalesce(v_step, 0),
          private.pimal_total(p_room_id));
  perform private.pimal_new_question(p_room_id);

  update public.rooms set status = 'playing' where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- A guess can be changed until the last one is in.
create function public.pimal_guess(p_room_id uuid, p_step int, p_value numeric)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.pimal_games := private.pimal_action(
           p_room_id, p_step, array['guessing']);
begin
  -- "NaN" counts as larger than any number, so the upper bound catches it.
  if p_value is null or p_value < 0 or p_value > 1000000000000000
     or p_value <> round(p_value, 6) then
    raise exception 'pimal_invalid_guess';
  end if;
  insert into public.pimal_guesses (room_id, player_id, value)
  values (p_room_id, auth.uid(), p_value)
  on conflict (room_id, player_id) do update set value = excluded.value;
  update public.pimal_games
  set done_ids = array_append(array_remove(done_ids, auth.uid()), auth.uid())
  where room_id = p_room_id;
  perform private.pimal_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- Replaces both of the caller's chips. A null slot takes a chip off the board.
create function public.pimal_bet(
  p_room_id uuid, p_step int,
  p_slot_1 int, p_extra_1 bigint, p_slot_2 int, p_extra_2 bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game    public.pimal_games := private.pimal_action(
              p_room_id, p_step, array['betting']);
  v_score   bigint;
  v_extra_1 bigint := case when p_slot_1 is null then 0 else coalesce(p_extra_1, 0) end;
  v_extra_2 bigint := case when p_slot_2 is null then 0 else coalesce(p_extra_2, 0) end;
begin
  if auth.uid() = any (v_game.done_ids) then
    raise exception 'pimal_bets_locked';
  end if;
  if coalesce(p_slot_1 not between 0 and jsonb_array_length(v_game.slots), false)
     or coalesce(p_slot_2 not between 0 and jsonb_array_length(v_game.slots), false)
     or v_extra_1 < 0 or v_extra_2 < 0 then
    raise exception 'invalid_action';
  end if;
  v_score := coalesce(
    (select score from public.pimal_scores
     where room_id = p_room_id and player_id = auth.uid()), 0);
  if v_extra_1 > v_score or v_extra_2 > v_score - v_extra_1 then
    raise exception 'pimal_not_enough_points';
  end if;

  delete from public.pimal_bets
  where room_id = p_room_id and player_id = auth.uid();
  insert into public.pimal_bets (room_id, player_id, chip, slot, extra)
  select p_room_id, auth.uid(), b.chip, b.slot, b.extra
  from (values (1, p_slot_1, v_extra_1), (2, p_slot_2, v_extra_2))
       b(chip, slot, extra)
  where b.slot is not null;
  perform private.touch(p_room_id);
end $$;

-- "Fertig": both chips are placed and stay where they are.
create function public.pimal_lock(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.pimal_games := private.pimal_action(
           p_room_id, p_step, array['betting']);
begin
  if auth.uid() = any (v_game.done_ids) then
    raise exception 'wrong_phase';
  end if;
  if (select count(*) from public.pimal_bets
      where room_id = p_room_id and player_id = auth.uid()) <> 2 then
    raise exception 'pimal_place_both';
  end if;
  update public.pimal_games set done_ids = array_append(done_ids, auth.uid())
  where room_id = p_room_id;
  perform private.pimal_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The host goes on without the people who are offline. Bets that weren't
-- finished don't count.
create function public.pimal_force(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.pimal_games := private.pimal_action(
           p_room_id, p_step, array['guessing', 'betting']);
begin
  perform private.require_host(p_room_id);
  if exists (select 1 from public.players p
             where p.room_id = p_room_id
               and p.user_id <> all (v_game.done_ids)
               and not private.is_stale(p_room_id, p.user_id)) then
    raise exception 'players_still_here';
  end if;
  if v_game.phase = 'guessing' then
    if cardinality(v_game.done_ids) = 0 then
      raise exception 'no_guesses_yet';
    end if;
    perform private.pimal_open_betting(p_room_id);
  else
    delete from public.pimal_bets
    where room_id = p_room_id and player_id <> all (v_game.done_ids);
    perform private.pimal_resolve(p_room_id);
  end if;
  perform private.touch(p_room_id);
end $$;

-- The host swaps out a bad question. After the result, this also takes back its
-- points. Either way it doesn't count.
create function public.pimal_replace(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.pimal_games := private.pimal_action(
           p_room_id, p_step, array['guessing', 'betting', 'result']);
begin
  perform private.require_host(p_room_id);
  if v_game.phase = 'result' then
    update public.pimal_scores s
    set score = s.score
      - (e.value ->> 'bonus')::bigint - (e.value ->> 'bets')::bigint
    from jsonb_each(v_game.result -> 'gains') e
    where s.room_id = p_room_id and s.player_id = e.key::uuid;
    delete from public.pimal_history
    where room_id = p_room_id and question_no = v_game.questions_done;
    update public.pimal_games set questions_done = questions_done - 1
    where room_id = p_room_id;
  end if;
  perform private.pimal_new_question(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- From the result to the next question, or to the end.
create function public.pimal_next(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.pimal_games := private.pimal_action(
           p_room_id, p_step, array['result']);
begin
  perform private.require_host(p_room_id);
  if v_game.questions_done >= v_game.questions_total then
    perform private.pimal_end(p_room_id);
  else
    perform private.pimal_new_question(p_room_id);
  end if;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create function public.pimal_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object('questions', private.pimal_total(p_room_id));
end $$;

-- Runs with the caller's rights, so RLS applies: until the betting, only your
-- own guess is there.
create function public.pimal_snapshot(p_room_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'game', to_jsonb(g) - 'room_id' - 'question_id' - 'phase_started_at',
    -- Measured here, because phone clocks differ.
    'phase_seconds', extract(epoch from now() - g.phase_started_at),
    'own_guess', (select q.value from public.pimal_guesses q
                  where q.room_id = p_room_id and q.player_id = auth.uid()),
    'bets', (select coalesce(jsonb_agg(
               to_jsonb(b) - 'room_id' order by b.player_id, b.chip), '[]')
             from public.pimal_bets b where b.room_id = p_room_id),
    'scores', (select coalesce(jsonb_object_agg(s.player_id, s.score), '{}')
               from public.pimal_scores s where s.room_id = p_room_id),
    'history', (select coalesce(
                  jsonb_agg(to_jsonb(h) - 'room_id' order by h.question_no), '[]')
                from public.pimal_history h where h.room_id = p_room_id)
  )
  from public.pimal_games g
  where g.room_id = p_room_id
$$;

-- ---------------------------------------------------------------------------
-- Leaving
-- ---------------------------------------------------------------------------

-- Keeps a running game consistent when a player leaves or is kicked.
create function private.pimal_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.pimal_games;
begin
  if not exists (select 1 from public.rooms
                 where id = old.room_id and status = 'playing') then
    return null;
  end if;
  select * into v_game from public.pimal_games where room_id = old.room_id;
  if not found then
    return null;
  end if;

  if (select count(*) from public.players where room_id = old.room_id) < 3 then
    perform private.pimal_end(old.room_id);
    return null;
  end if;

  -- A guess that is already on the board stays there for betting.
  delete from public.pimal_guesses
  where room_id = old.room_id and player_id = old.user_id;
  if v_game.phase in ('guessing', 'betting') then
    delete from public.pimal_bets
    where room_id = old.room_id and player_id = old.user_id;
    update public.pimal_games
    set done_ids = array_remove(done_ids, old.user_id)
    where room_id = old.room_id;
    perform private.pimal_check_done(old.room_id);
  end if;
  return null;
end $$;

create trigger pimal_player_removed
after delete on public.players
for each row execute function private.pimal_player_removed();

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table private.pimal_questions enable row level security;
alter table private.pimal_used      enable row level security;
alter table public.pimal_settings   enable row level security;
alter table public.pimal_games      enable row level security;
alter table public.pimal_guesses    enable row level security;
alter table public.pimal_bets       enable row level security;
alter table public.pimal_scores     enable row level security;
alter table public.pimal_history    enable row level security;

revoke all on private.pimal_questions, private.pimal_used
from anon, authenticated;
revoke all on
  public.pimal_settings, public.pimal_games, public.pimal_guesses,
  public.pimal_bets, public.pimal_scores, public.pimal_history
from anon, authenticated;
grant select on
  public.pimal_settings, public.pimal_games, public.pimal_guesses,
  public.pimal_bets, public.pimal_scores, public.pimal_history
to authenticated;

create policy "members can read settings" on public.pimal_settings
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the game" on public.pimal_games
  for select to authenticated using (private.is_member(room_id));
create policy "players can read their own guess" on public.pimal_guesses
  for select to authenticated
  using (player_id = auth.uid() and private.is_member(room_id));
create policy "members can read bets" on public.pimal_bets
  for select to authenticated using (private.is_member(room_id));
create policy "members can read scores" on public.pimal_scores
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the history" on public.pimal_history
  for select to authenticated using (private.is_member(room_id));

revoke execute on function
  public.pimal_set_settings(uuid, int),
  public.pimal_start(uuid),
  public.pimal_guess(uuid, int, numeric),
  public.pimal_bet(uuid, int, int, bigint, int, bigint),
  public.pimal_lock(uuid, int),
  public.pimal_force(uuid, int),
  public.pimal_replace(uuid, int),
  public.pimal_next(uuid, int),
  public.pimal_lobby(uuid),
  public.pimal_snapshot(uuid)
from public, anon;

grant execute on function
  public.pimal_set_settings(uuid, int),
  public.pimal_start(uuid),
  public.pimal_guess(uuid, int, numeric),
  public.pimal_bet(uuid, int, int, bigint, int, bigint),
  public.pimal_lock(uuid, int),
  public.pimal_force(uuid, int),
  public.pimal_replace(uuid, int),
  public.pimal_next(uuid, int),
  public.pimal_lobby(uuid),
  public.pimal_snapshot(uuid)
to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
