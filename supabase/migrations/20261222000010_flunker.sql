-- "Flunker". Everyone sees a sentence with a blank and writes a believable fake
-- for it. The fakes are shuffled in with the true answer (and a few made-up
-- ones if there are too few), and everyone votes for the one they think is
-- true. A right vote earns points, and so does every vote your fake collects.
--
-- Secrecy: the true answer and the made-up fakes stay in the private schema
-- until the reveal. Nothing in the public tables can be read directly; clients
-- only get what flunker_snapshot shows them: until the reveal not who wrote
-- which fake, who voted for what or which card is true.

insert into public.game_types (id, min_players, max_players)
values ('flunker', 3, 12);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Filled by the questions migration.
create table private.flunker_questions (
  id       int primary key,
  -- A sentence with a blank (____).
  question text not null,
  answer   text not null,
  -- Other spellings of the answer; a fake that close is turned away too.
  variants text[] not null default '{}',
  -- Made-up answers the app adds when the players' fakes are too few.
  decoys   text[] not null,
  -- Shown after the answer.
  fact     text not null,
  source   text not null
);

-- Questions a room has seen, across games.
create table private.flunker_used (
  room_id     uuid not null references public.rooms (id) on delete cascade,
  question_id int not null,
  primary key (room_id, question_id)
);

-- Chosen by the host; kept across games in a room.
create table public.flunker_settings (
  room_id uuid primary key references public.rooms (id) on delete cascade,
  rounds  int not null default 8 check (rounds in (5, 8, 12))
);

-- Secret in parts: only read through flunker_snapshot, never directly.
create table public.flunker_games (
  room_id          uuid primary key references public.rooms (id) on delete cascade,
  phase            text not null check (phase in (
                     'writing', 'voting', 'reveal', 'game_over')),
  -- Counts every new screen, against stale and double taps.
  step             int not null default 0,
  rounds_total     int not null,
  round_no         int not null default 0,
  question_id      int,
  question         text,
  -- The last two rounds count double.
  double           boolean not null default false,
  phase_started_at timestamptz not null default now(),
  -- Who has written a fake, or voted.
  done_ids         uuid[] not null default '{}',
  -- From voting on, shuffled: [{ text, kind: real | fake | house,
  -- authors: [{ id, name }] }]. Secret until revealed.
  cards            jsonb not null default '[]',
  -- The order the cards are shown in at the reveal (card numbers from 0), and
  -- how many of them are showing.
  reveal_order     int[] not null default '{}',
  revealed         int not null default 0,
  -- { gains: { player: { delta, correct, fooled, fell } }, fact, source },
  -- from the reveal on.
  result           jsonb
);

-- This round's fakes.
create table public.flunker_fakes (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  name      text not null,
  text      text not null,
  primary key (room_id, player_id)
);

-- This round's votes, by card number from 0.
create table public.flunker_votes (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  card      int not null check (card >= 0),
  primary key (room_id, player_id)
);

create table public.flunker_scores (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  score     int not null default 0,
  -- For the awards at the end: right votes, votes won with a fake, and votes
  -- for a fake.
  correct   int not null default 0,
  fooled    int not null default 0,
  fell      int not null default 0,
  primary key (room_id, player_id)
);

-- The rounds of this game.
create table public.flunker_history (
  room_id  uuid not null references public.rooms (id) on delete cascade,
  round_no int not null,
  question text not null,
  answer   text not null,
  fact     text not null,
  source   text not null,
  primary key (room_id, round_no)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- What two spellings are compared by: no capitals, accents, spaces, signs or
-- leading article.
create function private.flunker_norm(p_text text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
    regexp_replace(
      lower(translate(replace(btrim(p_text), 'ß', 'ss'),
        'äöüÄÖÜéèêëàâáîïíôóòûúùçñÉÈÊËÀÂÁÎÏÍÔÓÒÛÚÙÇÑ',
        'aouAOUeeeeaaaiiiooouuucnEEEEAAAIIIOOOUUUCN')),
      '^(der|die|das|ein|eine|einen|einem|einer|den|dem|des|the|a)\s+', ''),
    '[^a-z0-9]', '', 'g')
$$;

-- The number of typos between two short texts.
create function private.flunker_distance(a text, b text) returns int
language plpgsql immutable set search_path = '' as $$
declare
  la   int := char_length(a);
  lb   int := char_length(b);
  prev int[];
  cur  int[];
  cost int;
begin
  if la = 0 then return lb; end if;
  if lb = 0 then return la; end if;
  prev := array(select generate_series(0, lb));
  for i in 1..la loop
    cur := array[i];
    for j in 1..lb loop
      cost := case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end;
      cur := cur || least(prev[j + 1] + 1, cur[j] + 1, prev[j] + cost);
    end loop;
    prev := cur;
  end loop;
  return prev[lb + 1];
end $$;

-- Whether a fake is the answer or a typo of it. Short answers must match
-- exactly, so that "Rot" isn't turned away for "Kot".
create function private.flunker_too_close(p_question_id int, p_text text)
returns boolean
language plpgsql stable set search_path = '' as $$
declare
  q      private.flunker_questions;
  v_text text := private.flunker_norm(p_text);
  v_item text;
  v_norm text;
  v_limit int;
begin
  select * into q from private.flunker_questions where id = p_question_id;
  foreach v_item in array array[q.answer] || q.variants loop
    v_norm := private.flunker_norm(v_item);
    v_limit := case when char_length(v_norm) <= 4 then 0
                    when char_length(v_norm) <= 8 then 1
                    else 2 end;
    if private.flunker_distance(v_text, v_norm) <= v_limit then
      return true;
    end if;
  end loop;
  return false;
end $$;

create function private.flunker_total(p_room_id uuid) returns int
language sql stable set search_path = '' as $$
  select coalesce(
    (select rounds from public.flunker_settings where room_id = p_room_id), 8)
$$;

-- Common checks for every in-game action. p_step guards against stale or double
-- taps.
create function private.flunker_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.flunker_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.flunker_games;
begin
  select * into v_game from public.flunker_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or v_game.step <> p_step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  return v_game;
end $$;

-- A new question: the next round, or (p_next false) another one for this round.
create function private.flunker_new_question(p_room_id uuid, p_next boolean)
returns void
language plpgsql set search_path = '' as $$
declare
  v_question private.flunker_questions;
begin
  select * into v_question from private.flunker_questions q
  where not exists (select 1 from private.flunker_used u
                    where u.room_id = p_room_id and u.question_id = q.id)
  order by random() limit 1;
  if not found then
    delete from private.flunker_used where room_id = p_room_id;
    select * into v_question from private.flunker_questions
    order by random() limit 1;
  end if;
  insert into private.flunker_used (room_id, question_id)
  values (p_room_id, v_question.id);

  delete from public.flunker_fakes where room_id = p_room_id;
  delete from public.flunker_votes where room_id = p_room_id;
  update public.flunker_games set
    phase = 'writing',
    step = step + 1,
    round_no = round_no + case when p_next then 1 else 0 end,
    double = round_no + case when p_next then 1 else 0 end > rounds_total - 2,
    question_id = v_question.id,
    question = v_question.question,
    phase_started_at = now(),
    done_ids = '{}',
    cards = '[]',
    reveal_order = '{}',
    revealed = 0,
    result = null
  where room_id = p_room_id;
  update public.rooms set open_to_join = false where id = p_room_id;
end $$;

-- Shuffles the fakes in with the true answer, and tops up with made-up fakes
-- so that there are at least five cards.
create function private.flunker_open_voting(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game  public.flunker_games;
  q       private.flunker_questions;
  v_fakes int;
  v_cards jsonb;
begin
  select * into v_game from public.flunker_games where room_id = p_room_id;
  select * into q from private.flunker_questions where id = v_game.question_id;
  select count(distinct private.flunker_norm(text)) into v_fakes
  from public.flunker_fakes where room_id = p_room_id;

  with fakes as (
    -- The same fake from two people is one card with two authors.
    select private.flunker_norm(f.text) as n,
           min(f.text) as text,
           jsonb_agg(jsonb_build_object('id', f.player_id, 'name', f.name)
                     order by f.player_id) as authors
    from public.flunker_fakes f
    where f.room_id = p_room_id
    group by private.flunker_norm(f.text)
  ), house as (
    select d as text
    from unnest(q.decoys) d
    where private.flunker_norm(d) <> all (select n from fakes)
    order by random()
    limit greatest(0, 4 - v_fakes)
  ), cards as (
    select text, 'fake' as kind, authors from fakes
    union all
    select q.answer, 'real', '[]'::jsonb
    union all
    select text, 'house', '[]'::jsonb from house
  )
  select jsonb_agg(jsonb_build_object('text', text, 'kind', kind, 'authors', authors)
                   order by random())
  into v_cards
  from cards;

  update public.flunker_games set
    phase = 'voting',
    step = step + 1,
    phase_started_at = now(),
    done_ids = '{}',
    cards = v_cards
  where room_id = p_room_id;
end $$;

-- Works out the points, and the order the cards are shown in: the fewest votes
-- first, the true answer last. The points count once everything is shown.
create function private.flunker_open_reveal(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game  public.flunker_games;
  q       private.flunker_questions;
  v_mult  int;
  v_order int[];
  v_gains jsonb;
begin
  select * into v_game from public.flunker_games where room_id = p_room_id;
  select * into q from private.flunker_questions where id = v_game.question_id;
  v_mult := case when v_game.double then 2 else 1 end;

  with c as (
    select (ord - 1)::int as i, card ->> 'kind' as kind, card -> 'authors' as authors
    from jsonb_array_elements(v_game.cards) with ordinality x(card, ord)
  ), v as (
    select card as i, count(*)::int as n
    from public.flunker_votes where room_id = p_room_id group by card
  )
  select array_agg(c.i order by (c.kind = 'real'), coalesce(v.n, 0), random())
  into v_order
  from c left join v using (i);

  with c as (
    select (ord - 1)::int as i, card ->> 'kind' as kind, card -> 'authors' as authors
    from jsonb_array_elements(v_game.cards) with ordinality x(card, ord)
  ), votes as (
    select player_id as voter, card as i
    from public.flunker_votes where room_id = p_room_id
  ), parts as (
    -- A vote earns points if it is right ...
    select votes.voter as player_id,
           case when c.kind = 'real' then 1000 * v_mult else 0 end as delta,
           case when c.kind = 'real' then 1 else 0 end as correct,
           0 as fooled,
           case when c.kind = 'real' then 0 else 1 end as fell
    from votes join c using (i)
    union all
    -- ... and each vote for a fake earns its authors points.
    select (a ->> 'id')::uuid, 500 * v_mult, 0, 1, 0
    from votes join c using (i)
         cross join lateral jsonb_array_elements(c.authors) a
    where c.kind = 'fake'
  ), totals as (
    select player_id, sum(delta) as delta, sum(correct) as correct,
           sum(fooled) as fooled, sum(fell) as fell
    from parts group by player_id
  )
  select coalesce(jsonb_object_agg(player_id, jsonb_build_object(
           'delta', delta, 'correct', correct, 'fooled', fooled, 'fell', fell)),
         '{}')
  into v_gains
  from totals;

  update public.flunker_games set
    phase = 'reveal',
    step = step + 1,
    done_ids = '{}',
    reveal_order = v_order,
    revealed = 0,
    result = jsonb_build_object('gains', v_gains, 'fact', q.fact, 'source', q.source)
  where room_id = p_room_id;
  -- Newcomers can join between rounds.
  update public.rooms set open_to_join = true where id = p_room_id;
end $$;

-- The last card is up: the points count now.
create function private.flunker_apply_round(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game public.flunker_games;
  q      private.flunker_questions;
begin
  select * into v_game from public.flunker_games where room_id = p_room_id;
  select * into q from private.flunker_questions where id = v_game.question_id;

  insert into public.flunker_scores as s (room_id, player_id, score, correct, fooled, fell)
  select p_room_id, e.key::uuid,
         (e.value ->> 'delta')::int, (e.value ->> 'correct')::int,
         (e.value ->> 'fooled')::int, (e.value ->> 'fell')::int
  from jsonb_each(v_game.result -> 'gains') e
  -- Someone who has left gets nothing.
  join public.players p on p.room_id = p_room_id and p.user_id = e.key::uuid
  on conflict (room_id, player_id) do update set
    score = s.score + excluded.score,
    correct = s.correct + excluded.correct,
    fooled = s.fooled + excluded.fooled,
    fell = s.fell + excluded.fell;

  insert into public.flunker_history (room_id, round_no, question, answer, fact, source)
  values (p_room_id, v_game.round_no, v_game.question, q.answer, q.fact, q.source);
end $$;

-- Moves on once nobody is missing.
create function private.flunker_check_done(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game public.flunker_games;
begin
  select * into v_game from public.flunker_games where room_id = p_room_id;
  if v_game.phase not in ('writing', 'voting')
     or exists (select 1 from public.players p
                where p.room_id = p_room_id
                  and p.user_id <> all (v_game.done_ids)) then
    return;
  end if;
  if v_game.phase = 'writing' then
    perform private.flunker_open_voting(p_room_id);
  else
    perform private.flunker_open_reveal(p_room_id);
  end if;
end $$;

create function private.flunker_end(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.flunker_fakes where room_id = p_room_id;
  delete from public.flunker_votes where room_id = p_room_id;
  update public.flunker_games
  set phase = 'game_over', step = step + 1, cards = '[]', result = null
  where room_id = p_room_id;
  update public.rooms set status = 'finished', open_to_join = false
  where id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

create function public.flunker_set_settings(p_room_id uuid, p_rounds int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'flunker' then
    raise exception 'wrong_phase';
  end if;
  if p_rounds is null or p_rounds not in (5, 8, 12) then
    raise exception 'invalid_action';
  end if;
  insert into public.flunker_settings (room_id, rounds)
  values (p_room_id, p_rounds)
  on conflict (room_id) do update set rounds = excluded.rounds;
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

create function public.flunker_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_step int;
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'flunker' then
    raise exception 'wrong_phase';
  end if;
  if (select count(*) from public.players where room_id = p_room_id) < 3 then
    raise exception 'not_enough_players';
  end if;

  -- Counting on keeps taps from an earlier game outdated.
  select step into v_step from public.flunker_games where room_id = p_room_id;
  delete from public.flunker_games   where room_id = p_room_id;
  delete from public.flunker_fakes   where room_id = p_room_id;
  delete from public.flunker_votes   where room_id = p_room_id;
  delete from public.flunker_scores  where room_id = p_room_id;
  delete from public.flunker_history where room_id = p_room_id;
  insert into public.flunker_games (room_id, phase, step, rounds_total)
  values (p_room_id, 'writing', coalesce(v_step, 0), private.flunker_total(p_room_id));
  perform private.flunker_new_question(p_room_id, true);

  update public.rooms set status = 'playing' where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Writes or changes the caller's fake, until the last one is in.
create function public.flunker_write(p_room_id uuid, p_step int, p_text text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.flunker_games := private.flunker_action(
           p_room_id, p_step, array['writing']);
  v_text text := regexp_replace(btrim(coalesce(p_text, '')), '\s+', ' ', 'g');
  v_name text;
begin
  select name into v_name from public.players
  where room_id = p_room_id and user_id = auth.uid();
  if v_name is null then
    raise exception 'wrong_phase';
  end if;
  if char_length(v_text) not between 1 and 40
     or private.flunker_norm(v_text) = '' then
    raise exception 'flunker_invalid_fake';
  end if;
  if private.flunker_too_close(v_game.question_id, v_text) then
    raise exception 'flunker_too_close';
  end if;
  insert into public.flunker_fakes (room_id, player_id, name, text)
  values (p_room_id, auth.uid(), v_name, v_text)
  on conflict (room_id, player_id) do update set text = excluded.text;
  update public.flunker_games
  set done_ids = array_append(array_remove(done_ids, auth.uid()), auth.uid())
  where room_id = p_room_id;
  perform private.flunker_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- Votes for a card (counted from 0), until the last vote is in. Not for a card
-- the caller wrote.
create function public.flunker_vote(p_room_id uuid, p_step int, p_card int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.flunker_games := private.flunker_action(
           p_room_id, p_step, array['voting']);
begin
  if not exists (select 1 from public.players
                 where room_id = p_room_id and user_id = auth.uid()) then
    raise exception 'wrong_phase';
  end if;
  if p_card is null or p_card not between 0 and jsonb_array_length(v_game.cards) - 1 then
    raise exception 'invalid_action';
  end if;
  if exists (select 1
             from jsonb_array_elements(v_game.cards -> p_card -> 'authors') a
             where (a ->> 'id')::uuid = auth.uid()) then
    raise exception 'flunker_own_card';
  end if;
  insert into public.flunker_votes (room_id, player_id, card)
  values (p_room_id, auth.uid(), p_card)
  on conflict (room_id, player_id) do update set card = excluded.card;
  update public.flunker_games
  set done_ids = array_append(array_remove(done_ids, auth.uid()), auth.uid())
  where room_id = p_room_id;
  perform private.flunker_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The host moves on, with or without everyone: from writing to voting, from
-- voting to the reveal, and from the finished reveal to the next round.
create function public.flunker_next(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.flunker_games := private.flunker_action(
           p_room_id, p_step, array['writing', 'voting', 'reveal']);
begin
  perform private.require_host(p_room_id);
  if v_game.phase = 'writing' then
    perform private.flunker_open_voting(p_room_id);
  elsif v_game.phase = 'voting' then
    perform private.flunker_open_reveal(p_room_id);
  elsif v_game.revealed < jsonb_array_length(v_game.cards) then
    raise exception 'wrong_phase';
  elsif v_game.round_no >= v_game.rounds_total then
    perform private.flunker_end(p_room_id);
  else
    perform private.flunker_new_question(p_room_id, true);
  end if;
  perform private.touch(p_room_id);
end $$;

-- The host shows the next card. p_revealed is how many the caller sees, so that
-- a double tap doesn't show two.
create function public.flunker_reveal(p_room_id uuid, p_step int, p_revealed int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.flunker_games := private.flunker_action(
           p_room_id, p_step, array['reveal']);
begin
  perform private.require_host(p_room_id);
  if p_revealed is distinct from v_game.revealed
     or v_game.revealed >= jsonb_array_length(v_game.cards) then
    raise exception 'wrong_phase';
  end if;
  update public.flunker_games set revealed = revealed + 1
  where room_id = p_room_id;
  if v_game.revealed + 1 = jsonb_array_length(v_game.cards) then
    perform private.flunker_apply_round(p_room_id);
  end if;
  perform private.touch(p_room_id);
end $$;

-- The host swaps out a bad question; fakes and votes of this round are gone.
create function public.flunker_replace(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.flunker_games := private.flunker_action(
           p_room_id, p_step, array['writing', 'voting']);
begin
  perform private.require_host(p_room_id);
  perform private.flunker_new_question(p_room_id, false);
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create function public.flunker_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object('rounds', private.flunker_total(p_room_id));
end $$;

-- Per viewer. The cards say nothing about who wrote them or whether they are
-- true until the reveal shows them, one by one.
create function public.flunker_snapshot(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  g       public.flunker_games;
  v_count int;
  v_shown int[];
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  select * into g from public.flunker_games where room_id = p_room_id;
  if not found then
    return null;
  end if;
  v_count := jsonb_array_length(g.cards);
  v_shown := g.reveal_order[1:g.revealed];

  return jsonb_build_object(
    'game', jsonb_build_object(
      'phase', g.phase, 'step', g.step, 'rounds_total', g.rounds_total,
      'round_no', g.round_no, 'question', g.question, 'double', g.double,
      'done_ids', g.done_ids, 'revealed', g.revealed, 'card_count', v_count),
    -- Measured here, because phone clocks differ.
    'phase_seconds', extract(epoch from now() - g.phase_started_at),
    'own_fake', (select f.text from public.flunker_fakes f
                 where f.room_id = p_room_id and f.player_id = auth.uid()),
    'own_vote', (select v.card from public.flunker_votes v
                 where v.room_id = p_room_id and v.player_id = auth.uid()),
    'cards', case when g.phase in ('voting', 'reveal') then (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'text', c.card ->> 'text',
          'mine', exists (select 1
                          from jsonb_array_elements(c.card -> 'authors') a
                          where (a ->> 'id')::uuid = auth.uid()))
        || case when g.phase = 'reveal' and (c.ord - 1)::int = any (v_shown) then
             jsonb_build_object(
               'shown', true,
               'pos', array_position(v_shown, (c.ord - 1)::int),
               'kind', c.card ->> 'kind',
               'authors', c.card -> 'authors',
               'voters', (select coalesce(jsonb_agg(
                            jsonb_build_object('id', p.user_id, 'name', p.name)
                            order by p.seat_order), '[]')
                          from public.flunker_votes v
                          join public.players p
                            on p.room_id = v.room_id and p.user_id = v.player_id
                          where v.room_id = p_room_id
                            and v.card = (c.ord - 1)::int))
           else '{}'::jsonb end
        order by c.ord), '[]'::jsonb)
      from jsonb_array_elements(g.cards) with ordinality c(card, ord))
      else '[]'::jsonb end,
    -- The points and the fact come with the last card.
    'result', case when g.phase = 'reveal' and v_count > 0
                        and g.revealed >= v_count then g.result end,
    'scores', (select coalesce(jsonb_object_agg(s.player_id, s.score), '{}')
               from public.flunker_scores s where s.room_id = p_room_id),
    'stats', (select coalesce(jsonb_object_agg(s.player_id, jsonb_build_object(
                'correct', s.correct, 'fooled', s.fooled, 'fell', s.fell)), '{}')
              from public.flunker_scores s where s.room_id = p_room_id),
    'history', (select coalesce(jsonb_agg(jsonb_build_object(
                  'round_no', h.round_no, 'question', h.question,
                  'answer', h.answer, 'fact', h.fact, 'source', h.source)
                order by h.round_no), '[]')
                from public.flunker_history h where h.room_id = p_room_id));
end $$;

-- ---------------------------------------------------------------------------
-- Leaving
-- ---------------------------------------------------------------------------

-- Keeps a running game consistent when a player leaves or is kicked. Their fake
-- stays in the round, but their vote doesn't, and they get no points.
create function private.flunker_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.flunker_games;
begin
  if not exists (select 1 from public.rooms
                 where id = old.room_id and status = 'playing') then
    return null;
  end if;
  select * into v_game from public.flunker_games where room_id = old.room_id;
  if not found then
    return null;
  end if;

  if (select count(*) from public.players where room_id = old.room_id) < 3 then
    perform private.flunker_end(old.room_id);
    return null;
  end if;

  delete from public.flunker_votes
  where room_id = old.room_id and player_id = old.user_id;
  if v_game.phase in ('writing', 'voting') then
    update public.flunker_games
    set done_ids = array_remove(done_ids, old.user_id)
    where room_id = old.room_id;
    perform private.flunker_check_done(old.room_id);
  end if;
  return null;
end $$;

create trigger flunker_player_removed
after delete on public.players
for each row execute function private.flunker_player_removed();

-- Clearing a room's game rows keeps the settings and the questions seen.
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
end $$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table private.flunker_questions enable row level security;
alter table private.flunker_used      enable row level security;
alter table public.flunker_settings   enable row level security;
alter table public.flunker_games      enable row level security;
alter table public.flunker_fakes      enable row level security;
alter table public.flunker_votes      enable row level security;
alter table public.flunker_scores     enable row level security;
alter table public.flunker_history    enable row level security;

revoke all on private.flunker_questions, private.flunker_used
from anon, authenticated;
revoke all on
  public.flunker_settings, public.flunker_games, public.flunker_fakes,
  public.flunker_votes, public.flunker_scores, public.flunker_history
from anon, authenticated;

revoke execute on function
  public.flunker_set_settings(uuid, int),
  public.flunker_start(uuid),
  public.flunker_write(uuid, int, text),
  public.flunker_vote(uuid, int, int),
  public.flunker_next(uuid, int),
  public.flunker_reveal(uuid, int, int),
  public.flunker_replace(uuid, int),
  public.flunker_lobby(uuid),
  public.flunker_snapshot(uuid)
from public, anon;

grant execute on function
  public.flunker_set_settings(uuid, int),
  public.flunker_start(uuid),
  public.flunker_write(uuid, int, text),
  public.flunker_vote(uuid, int, int),
  public.flunker_next(uuid, int),
  public.flunker_reveal(uuid, int, int),
  public.flunker_replace(uuid, int),
  public.flunker_lobby(uuid),
  public.flunker_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
