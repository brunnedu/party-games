-- "Eis bis Zäh". Everyone gets a secret number from 1 to 10 and answers the
-- captain's question accordingly. The captain then reveals the numbers one by
-- one, trying to go from low to high. There is no fixed end: every revealed
-- number adds a unicorn, or a poop if it is lower than the one before.
--
-- The questions live in the app, because everyone may browse them. The database
-- only stores the one in play.
--
-- Secrecy: a number can only be read by its owner until the captain reveals it.

insert into public.game_types (id, min_players, max_players)
values ('eis-bis-zaeh', 3, 10);

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- Chosen by the host; kept across games in a room.
create table public.zaeh_settings (
  room_id   uuid primary key references public.rooms (id) on delete cascade,
  order_ids uuid[] not null default '{}',
  decks     text not null default 'classic'
              check (decks in ('classic', 'adult', 'mixed'))
);

-- Everything in this table is public within the room.
create table public.zaeh_games (
  room_id        uuid primary key references public.rooms (id) on delete cascade,
  -- choosing: nobody has been captain yet. round: numbers are dealt.
  -- done: all revealed. In choosing and done, anyone can start the next round.
  phase          text not null check (phase in (
                   'choosing', 'round', 'done', 'game_over')),
  -- Counts every new screen, against stale and double taps.
  step           int not null default 0,
  -- Completed rounds.
  rounds_played  int not null default 0,
  captain_id     uuid,
  -- Players of this round in answer order, the captain first.
  player_ids     uuid[] not null default '{}',
  -- Null for the captain's own question, which may also have no text.
  question_id    text,
  question       text,
  scale_from     text,
  scale_to       text,
  -- Typed answers, { player: text }. Spoken answers aren't recorded.
  answers        jsonb not null default '{}',
  -- Revealed numbers in order: [{ player_id, number, mistake }]
  reveals        jsonb not null default '[]',
  -- Totals of the completed rounds.
  unicorns       int not null default 0,
  poops          int not null default 0,
  -- Who has been captain in this game.
  captain_ids    uuid[] not null default '{}'
);

-- This round's secret numbers.
create table public.zaeh_numbers (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  number    int not null check (number between 1 and 10),
  primary key (room_id, player_id),
  unique (room_id, number)
);

create table public.zaeh_history (
  room_id    uuid not null references public.rooms (id) on delete cascade,
  round_no   int not null,
  captain_id uuid not null,
  question   text,
  scale_from text,
  scale_to   text,
  reveals    jsonb not null,
  primary key (room_id, round_no)
);

-- Questions a room has completed a round with, across games.
create table public.zaeh_played (
  room_id     uuid not null references public.rooms (id) on delete cascade,
  question_id text not null,
  primary key (room_id, question_id)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

-- The saved order, without people who left and with newcomers at the end.
create function private.zaeh_order(p_room_id uuid) returns uuid[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(p.user_id order by
           array_position(s.order_ids, p.user_id) nulls last, p.seat_order), '{}')
  from public.players p
  left join public.zaeh_settings s on s.room_id = p.room_id
  where p.room_id = p_room_id
$$;

create function private.zaeh_decks(p_room_id uuid) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select decks from public.zaeh_settings where room_id = p_room_id),
    'classic')
$$;

-- Common checks for every in-game action. p_step guards against stale or double
-- clicks.
create function private.zaeh_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.zaeh_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.zaeh_games;
begin
  select * into v_game from public.zaeh_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or v_game.step <> p_step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  return v_game;
end $$;

-- Throws away the running round, if any. It doesn't count.
create function private.zaeh_discard_round(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.zaeh_numbers where room_id = p_room_id;
  update public.zaeh_games set
    phase = 'choosing',
    step = step + 1,
    captain_id = null,
    player_ids = '{}',
    question_id = null,
    question = null,
    scale_from = null,
    scale_to = null,
    answers = '{}',
    reveals = '[]'
  where room_id = p_room_id;
  update public.rooms set open_to_join = true where id = p_room_id;
end $$;

-- Once everyone's number is revealed, the round counts.
create function private.zaeh_check_done(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
declare
  v_game  public.zaeh_games;
  v_poops int;
begin
  select * into v_game from public.zaeh_games where room_id = p_room_id;
  if v_game.phase <> 'round'
     or exists (select 1 from unnest(v_game.player_ids) p
                where not exists (
                  select 1 from jsonb_array_elements(v_game.reveals) r
                  where (r ->> 'player_id')::uuid = p)) then
    return;
  end if;

  select count(*) filter (where (r ->> 'mistake')::boolean) into v_poops
  from jsonb_array_elements(v_game.reveals) r;

  -- The answers are kept with the reveals, for looking back.
  insert into public.zaeh_history
    (room_id, round_no, captain_id, question, scale_from, scale_to, reveals)
  select p_room_id, v_game.rounds_played + 1, v_game.captain_id,
         v_game.question, v_game.scale_from, v_game.scale_to,
         coalesce(jsonb_agg(
           r || jsonb_build_object('answer', v_game.answers -> (r ->> 'player_id'))
           order by i), '[]')
  from jsonb_array_elements(v_game.reveals) with ordinality e(r, i);

  if v_game.question_id is not null then
    insert into public.zaeh_played (room_id, question_id)
    values (p_room_id, v_game.question_id)
    on conflict do nothing;
  end if;

  delete from public.zaeh_numbers where room_id = p_room_id;
  update public.zaeh_games set
    phase = 'done',
    step = step + 1,
    rounds_played = rounds_played + 1,
    unicorns = unicorns + jsonb_array_length(v_game.reveals) - v_poops,
    poops = poops + v_poops,
    captain_ids = array_append(
      array_remove(captain_ids, v_game.captain_id), v_game.captain_id)
  where room_id = p_room_id;
  update public.rooms set open_to_join = true where id = p_room_id;
end $$;

create function private.zaeh_end(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  perform private.zaeh_discard_round(p_room_id);
  update public.zaeh_games set phase = 'game_over' where room_id = p_room_id;
  update public.rooms set status = 'finished', open_to_join = false
  where id = p_room_id;
end $$;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

-- A null argument keeps the current value. The order can only be set in the
-- lobby; the decks also between rounds.
create function public.zaeh_set_settings(
  p_room_id uuid, p_order uuid[] default null, p_decks text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room  public.rooms := private.lock_room(p_room_id);
  v_order uuid[];
begin
  perform private.require_host(p_room_id);
  if v_room.game_type <> 'eis-bis-zaeh' then
    raise exception 'wrong_phase';
  end if;
  if v_room.status <> 'lobby'
     and (p_order is not null
          or not exists (select 1 from public.zaeh_games
                         where room_id = p_room_id
                           and phase in ('choosing', 'done'))) then
    raise exception 'wrong_phase';
  end if;
  v_order := coalesce(p_order, private.zaeh_order(p_room_id));
  -- Exactly the players in the room, each once.
  if cardinality(v_order) <> (select count(*) from public.players
                              where room_id = p_room_id)
     or (select count(distinct p.user_id) from public.players p
         where p.room_id = p_room_id and p.user_id = any (v_order))
        <> cardinality(v_order) then
    raise exception 'players_changed';
  end if;
  if p_decks is not null and p_decks not in ('classic', 'adult', 'mixed') then
    raise exception 'invalid_action';
  end if;

  insert into public.zaeh_settings as s (room_id, order_ids, decks)
  values (p_room_id, v_order, coalesce(p_decks, 'classic'))
  on conflict (room_id) do update set
    order_ids = excluded.order_ids,
    decks = coalesce(p_decks, s.decks);
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

create function public.zaeh_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'eis-bis-zaeh' then
    raise exception 'wrong_phase';
  end if;
  if (select count(*) from public.players where room_id = p_room_id) < 3 then
    raise exception 'not_enough_players';
  end if;

  delete from public.zaeh_games   where room_id = p_room_id;
  delete from public.zaeh_numbers where room_id = p_room_id;
  delete from public.zaeh_history where room_id = p_room_id;
  insert into public.zaeh_games (room_id, phase) values (p_room_id, 'choosing');

  update public.rooms set status = 'playing', open_to_join = true
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- "Ich bin Käpten": the caller becomes captain with this question, and the
-- numbers are dealt. The first one wins; everyone else is then out of date.
-- p_question_id is null for the captain's own question.
create function public.zaeh_claim(
  p_room_id uuid, p_step int, p_question_id text default null,
  p_question text default null, p_from text default null,
  p_to text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game     public.zaeh_games := private.zaeh_action(
               p_room_id, p_step, array['choosing', 'done']);
  v_decks    text := private.zaeh_decks(p_room_id);
  v_question text := nullif(btrim(coalesce(p_question, ''), E' \t\r\n'), '');
  v_from     text := nullif(btrim(coalesce(p_from, ''), E' \t\r\n'), '');
  v_to       text := nullif(btrim(coalesce(p_to, ''), E' \t\r\n'), '');
  v_order    uuid[];
  v_start    int;
begin
  if p_question_id is not null then
    -- "k..." is classic, "a..." is 18+.
    if p_question_id !~ '^[ka][0-9]{1,4}$'
       or v_question is null or v_from is null or v_to is null then
      raise exception 'invalid_action';
    end if;
    if (v_decks = 'classic' and p_question_id !~ '^k')
       or (v_decks = 'adult' and p_question_id !~ '^a') then
      raise exception 'zaeh_deck_not_selected';
    end if;
  end if;
  if char_length(v_question) > 200 or char_length(v_from) > 80
     or char_length(v_to) > 80 then
    raise exception 'zaeh_question_too_long';
  end if;
  if (select count(*) from public.players where room_id = p_room_id) < 3 then
    raise exception 'not_enough_players';
  end if;

  v_order := private.zaeh_order(p_room_id);
  v_start := array_position(v_order, auth.uid());
  v_order := v_order[v_start:] || v_order[:v_start - 1];

  delete from public.zaeh_numbers where room_id = p_room_id;
  -- Different numbers for everyone, the captain included.
  with numbers as (
    select n, row_number() over (order by random()) as i
    from generate_series(1, 10) n
  )
  insert into public.zaeh_numbers (room_id, player_id, number)
  select p_room_id, p.id, numbers.n
  from unnest(v_order) with ordinality p(id, i)
  join numbers on numbers.i = p.i;

  update public.zaeh_games set
    phase = 'round',
    step = v_game.step + 1,
    captain_id = auth.uid(),
    player_ids = v_order,
    question_id = p_question_id,
    question = v_question,
    scale_from = v_from,
    scale_to = v_to,
    answers = '{}',
    reveals = '[]'
  where room_id = p_room_id;
  update public.rooms set open_to_join = false where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Typing is optional. Answers can be changed or removed (empty text) until the
-- first number is revealed.
create function public.zaeh_answer(p_room_id uuid, p_step int, p_answer text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game   public.zaeh_games := private.zaeh_action(
             p_room_id, p_step, array['round']);
  v_answer text := btrim(coalesce(p_answer, ''), E' \t\r\n');
begin
  if auth.uid() <> all (v_game.player_ids) then
    raise exception 'wrong_role';
  end if;
  if jsonb_array_length(v_game.reveals) > 0 then
    raise exception 'zaeh_reveal_started';
  end if;
  if char_length(v_answer) > 100 then
    raise exception 'invalid_answer';
  end if;
  update public.zaeh_games set
    answers = case when v_answer = '' then answers - auth.uid()::text
                   else answers || jsonb_build_object(auth.uid()::text, v_answer)
              end
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- The captain reveals one player's number. p_position is how many are revealed
-- already, so that a double tap can't reveal two.
create function public.zaeh_reveal(
  p_room_id uuid, p_step int, p_player_id uuid, p_position int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game     public.zaeh_games := private.zaeh_action(
               p_room_id, p_step, array['round']);
  v_number   int;
  v_previous int;
begin
  if v_game.captain_id <> auth.uid() then
    raise exception 'wrong_role';
  end if;
  if jsonb_array_length(v_game.reveals) <> p_position
     or p_player_id <> all (v_game.player_ids)
     or exists (select 1 from jsonb_array_elements(v_game.reveals) r
                where (r ->> 'player_id')::uuid = p_player_id) then
    raise exception 'wrong_phase';
  end if;
  select number into v_number from public.zaeh_numbers
  where room_id = p_room_id and player_id = p_player_id;
  -- A mistake only compares with the number revealed just before.
  v_previous := (v_game.reveals -> -1 ->> 'number')::int;

  update public.zaeh_games set
    reveals = reveals || jsonb_build_array(jsonb_build_object(
      'player_id', p_player_id,
      'number', v_number,
      'mistake', coalesce(v_number < v_previous, false)))
  where room_id = p_room_id;
  perform private.zaeh_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The captain can start over until the first reveal; the host at any time, for
-- example if the captain's phone has died. The round doesn't count.
create function public.zaeh_cancel(p_room_id uuid, p_step int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.zaeh_games := private.zaeh_action(
           p_room_id, p_step, array['round']);
begin
  if not exists (select 1 from public.rooms
                 where id = p_room_id and host_id = auth.uid()) then
    if v_game.captain_id <> auth.uid() then
      raise exception 'wrong_role';
    end if;
    if jsonb_array_length(v_game.reveals) > 0 then
      raise exception 'zaeh_reveal_started';
    end if;
  end if;
  perform private.zaeh_discard_round(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- The host ends the game and everyone sees the totals. A running round doesn't
-- count.
create function public.zaeh_finish(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'playing' or v_room.game_type <> 'eis-bis-zaeh' then
    raise exception 'wrong_phase';
  end if;
  -- Keeps a finished round on screen out of the way, too.
  perform private.zaeh_end(p_room_id);
  perform private.touch(p_room_id);
end $$;

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create function public.zaeh_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object(
    'order_ids', to_jsonb(private.zaeh_order(p_room_id)),
    'decks', private.zaeh_decks(p_room_id),
    'played', (select coalesce(jsonb_agg(question_id), '[]')
               from public.zaeh_played where room_id = p_room_id));
end $$;

-- Runs with the caller's rights, so RLS applies: only your own number is there.
create function public.zaeh_snapshot(p_room_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'game', to_jsonb(g) - 'room_id',
    'own_number', (select n.number from public.zaeh_numbers n
                   where n.room_id = p_room_id and n.player_id = auth.uid()),
    'decks', coalesce(
      (select s.decks from public.zaeh_settings s where s.room_id = p_room_id),
      'classic'),
    'played', (select coalesce(jsonb_agg(p.question_id), '[]')
               from public.zaeh_played p where p.room_id = p_room_id),
    'history', (select coalesce(
                  jsonb_agg(to_jsonb(h) - 'room_id' order by h.round_no), '[]')
                from public.zaeh_history h where h.room_id = p_room_id)
  )
  from public.zaeh_games g
  where g.room_id = p_room_id
$$;

-- ---------------------------------------------------------------------------
-- Leaving
-- ---------------------------------------------------------------------------

-- Keeps a running game consistent when a player leaves or is kicked.
create function private.zaeh_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.zaeh_games;
begin
  if not exists (select 1 from public.rooms
                 where id = old.room_id and status = 'playing') then
    return null;
  end if;
  select * into v_game from public.zaeh_games where room_id = old.room_id;
  if not found then
    return null;
  end if;

  if (select count(*) from public.players where room_id = old.room_id) < 3 then
    perform private.zaeh_end(old.room_id);
    return null;
  end if;

  if v_game.phase <> 'round' or old.user_id <> all (v_game.player_ids) then
    return null;
  end if;
  if v_game.captain_id = old.user_id then
    perform private.zaeh_discard_round(old.room_id);
    return null;
  end if;

  -- The round goes on without them. A number already revealed stays.
  delete from public.zaeh_numbers
  where room_id = old.room_id and player_id = old.user_id;
  update public.zaeh_games set
    player_ids = array_remove(player_ids, old.user_id),
    answers = answers - old.user_id::text
  where room_id = old.room_id;
  perform private.zaeh_check_done(old.room_id);
  return null;
end $$;

create trigger zaeh_player_removed
after delete on public.players
for each row execute function private.zaeh_player_removed();

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table public.zaeh_settings enable row level security;
alter table public.zaeh_games    enable row level security;
alter table public.zaeh_numbers  enable row level security;
alter table public.zaeh_history  enable row level security;
alter table public.zaeh_played   enable row level security;

revoke all on
  public.zaeh_settings, public.zaeh_games, public.zaeh_numbers,
  public.zaeh_history, public.zaeh_played
from anon, authenticated;
grant select on
  public.zaeh_settings, public.zaeh_games, public.zaeh_numbers,
  public.zaeh_history, public.zaeh_played
to authenticated;

create policy "members can read settings" on public.zaeh_settings
  for select to authenticated using (private.is_member(room_id));
create policy "members can read the game" on public.zaeh_games
  for select to authenticated using (private.is_member(room_id));
create policy "players can read their own number" on public.zaeh_numbers
  for select to authenticated
  using (player_id = auth.uid() and private.is_member(room_id));
create policy "members can read the history" on public.zaeh_history
  for select to authenticated using (private.is_member(room_id));
create policy "members can read played questions" on public.zaeh_played
  for select to authenticated using (private.is_member(room_id));

revoke execute on function
  public.zaeh_set_settings(uuid, uuid[], text),
  public.zaeh_start(uuid),
  public.zaeh_claim(uuid, int, text, text, text, text),
  public.zaeh_answer(uuid, int, text),
  public.zaeh_reveal(uuid, int, uuid, int),
  public.zaeh_cancel(uuid, int),
  public.zaeh_finish(uuid),
  public.zaeh_lobby(uuid),
  public.zaeh_snapshot(uuid)
from public, anon;

grant execute on function
  public.zaeh_set_settings(uuid, uuid[], text),
  public.zaeh_start(uuid),
  public.zaeh_claim(uuid, int, text, text, text, text),
  public.zaeh_answer(uuid, int, text),
  public.zaeh_reveal(uuid, int, uuid, int),
  public.zaeh_cancel(uuid, int),
  public.zaeh_finish(uuid),
  public.zaeh_lobby(uuid),
  public.zaeh_snapshot(uuid)
to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
