-- "Tüüfgang". Two players get to know each other: questions in three depths,
-- five turns each. One picks one of two questions for the other, both answer
-- aloud. No answers are stored, only which questions a room has had.
--
-- The questions live in the app. The database only learns their ids: "s..."
-- (light), "t..." (personal) or "f..." (deep).

insert into public.game_types (id, min_players, max_players)
values ('tueefgang', 2, 2);

-- Everything in this table is public within the room; nothing in it is secret.
create table public.tueefgang_games (
  room_id    uuid primary key references public.rooms (id) on delete cascade,
  -- pick: the asker chooses. talk: both answer. pause: between depths.
  -- gaze: the optional minute at the end.
  phase      text not null check (phase in (
               'pick', 'talk', 'pause', 'gaze', 'game_over')),
  -- Counts every new screen, against stale and double taps.
  step       int not null default 0,
  player_ids uuid[] not null,
  level      int not null default 1 check (level between 1 and 3),
  turn       int not null default 1 check (turn between 1 and 5),
  -- One shuffled deck per depth; pos is where the current one stands.
  deck_1     text[] not null,
  deck_2     text[] not null,
  deck_3     text[] not null,
  pos        int not null default 0,
  -- Who picks the question this turn.
  asker      uuid not null,
  -- The picked question, while talking.
  question   text,
  -- The game ended because someone left.
  left_early boolean not null default false
);

-- Questions a room has talked about, so that fresh ones come first.
create table public.tueefgang_played (
  room_id     uuid not null references public.rooms (id) on delete cascade,
  question_id text not null,
  primary key (room_id, question_id)
);

-- ---------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------

create function private.tueefgang_action(
  p_room_id uuid, p_step int, p_phases text[])
returns public.tueefgang_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.tueefgang_games;
begin
  select * into v_game from public.tueefgang_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or p_step is distinct from v_game.step
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  if auth.uid() <> all (v_game.player_ids) then
    raise exception 'wrong_role';
  end if;
  return v_game;
end $$;

-- The two questions on offer. A deck that runs out starts over.
create function private.tueefgang_options(p_deck text[], p_pos int)
returns text[]
language sql immutable set search_path = '' as $$
  select array[p_deck[p_pos % cardinality(p_deck) + 1],
               p_deck[(p_pos + 1) % cardinality(p_deck) + 1]]
$$;

-- ---------------------------------------------------------------------------
-- Game functions (callable by clients)
-- ---------------------------------------------------------------------------

create function public.tueefgang_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object(
    'played', (select coalesce(jsonb_agg(question_id), '[]')
               from public.tueefgang_played where room_id = p_room_id));
end $$;

-- From the lobby, or straight from the end of a game ("play again"). The decks
-- are the app's shuffled question ids.
create function public.tueefgang_start(
  p_room_id uuid, p_light text[], p_mid text[], p_deep text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room    public.rooms := private.lock_room(p_room_id);
  v_players uuid[];
  v_step    int;
  v_deck    record;
begin
  perform private.require_host(p_room_id);
  if v_room.status not in ('lobby', 'finished')
     or v_room.game_type <> 'tueefgang' then
    raise exception 'wrong_phase';
  end if;
  -- Drawn, so it is open who is first.
  select array_agg(user_id order by random()) into v_players
  from public.players where room_id = p_room_id;
  if cardinality(v_players) is distinct from 2 then
    raise exception 'not_enough_players';
  end if;
  -- Two questions for each of the five turns, none twice.
  for v_deck in
    select * from (values ('s', p_light), ('t', p_mid), ('f', p_deep)) d(letter, ids)
  loop
    if coalesce(cardinality(v_deck.ids), 0) not between 10 and 200
       or (select count(distinct q) from unnest(v_deck.ids) q
           where q ~ ('^' || v_deck.letter || '[0-9]{1,3}$'))
          <> cardinality(v_deck.ids) then
      raise exception 'invalid_action';
    end if;
  end loop;

  -- The step keeps counting, so that a tap from the last game can't count.
  select coalesce(max(step), -1) + 1 into v_step
  from public.tueefgang_games where room_id = p_room_id;
  delete from public.tueefgang_games where room_id = p_room_id;

  insert into public.tueefgang_games
    (room_id, phase, step, player_ids, deck_1, deck_2, deck_3, asker)
  values (p_room_id, 'pick', v_step, v_players, p_light, p_mid, p_deep,
          v_players[1]);

  update public.rooms set status = 'playing', open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- The asker takes one of the two questions.
create function public.tueefgang_pick(
  p_room_id uuid, p_step int, p_question text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.tueefgang_games :=
           private.tueefgang_action(p_room_id, p_step, array['pick']);
begin
  if v_game.asker <> auth.uid() then
    raise exception 'wrong_role';
  end if;
  if p_question is null or p_question <> all (private.tueefgang_options(
       case v_game.level when 1 then v_game.deck_1
                         when 2 then v_game.deck_2
                         else v_game.deck_3 end, v_game.pos)) then
    raise exception 'invalid_action';
  end if;
  update public.tueefgang_games
  set phase = 'talk', step = step + 1, question = p_question
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- "Andere Frage": either may, without giving a reason.
create function public.tueefgang_swap(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.tueefgang_action(p_room_id, p_step, array['pick', 'talk']);
  update public.tueefgang_games
  set phase = 'pick', step = step + 1, pos = pos + 2, question = null
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- "Weiter": one tap is enough, as the two are talking anyway.
create function public.tueefgang_next(p_room_id uuid, p_step int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game  public.tueefgang_games :=
            private.tueefgang_action(p_room_id, p_step,
                                     array['talk', 'pause', 'gaze']);
  v_other uuid;
begin
  v_other := case when v_game.asker = v_game.player_ids[1]
                  then v_game.player_ids[2] else v_game.player_ids[1] end;
  if v_game.phase = 'talk' then
    insert into public.tueefgang_played (room_id, question_id)
    values (p_room_id, v_game.question)
    on conflict do nothing;
    if v_game.turn < 5 then
      update public.tueefgang_games
      set phase = 'pick', step = step + 1, turn = turn + 1, pos = pos + 2,
          asker = v_other, question = null
      where room_id = p_room_id;
    else
      update public.tueefgang_games
      set phase = case when level < 3 then 'pause' else 'gaze' end,
          step = step + 1, question = null
      where room_id = p_room_id;
    end if;
  elsif v_game.phase = 'pause' then
    update public.tueefgang_games
    set phase = 'pick', step = step + 1, level = level + 1, turn = 1, pos = 0,
        asker = v_other
    where room_id = p_room_id;
  else
    update public.tueefgang_games
    set phase = 'game_over', step = step + 1
    where room_id = p_room_id;
    update public.rooms set status = 'finished' where id = p_room_id;
  end if;
  perform private.touch(p_room_id);
end $$;

-- The game needs both: if one leaves or is removed, it is over.
create function private.tueefgang_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.rooms
             where id = old.room_id and status = 'playing')
     and exists (select 1 from public.tueefgang_games
                 where room_id = old.room_id
                   and old.user_id = any (player_ids)) then
    update public.tueefgang_games
    set phase = 'game_over', step = step + 1, question = null, left_early = true
    where room_id = old.room_id;
    update public.rooms set status = 'finished' where id = old.room_id;
  end if;
  return null;
end $$;

create trigger tueefgang_player_removed
after delete on public.players
for each row execute function private.tueefgang_player_removed();

-- ---------------------------------------------------------------------------
-- Reading
-- ---------------------------------------------------------------------------

create function public.tueefgang_snapshot(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_game public.tueefgang_games;
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  select * into v_game from public.tueefgang_games where room_id = p_room_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'game', to_jsonb(v_game)
              - array['room_id', 'deck_1', 'deck_2', 'deck_3', 'pos'],
    'options', to_jsonb(private.tueefgang_options(
      case v_game.level when 1 then v_game.deck_1
                        when 2 then v_game.deck_2
                        else v_game.deck_3 end, v_game.pos)));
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
end $$;

-- ---------------------------------------------------------------------------
-- Access control
-- ---------------------------------------------------------------------------

alter table public.tueefgang_games  enable row level security;
alter table public.tueefgang_played enable row level security;

revoke all on public.tueefgang_games, public.tueefgang_played
from anon, authenticated;
grant select on public.tueefgang_games, public.tueefgang_played
to authenticated;

create policy "members can read the game" on public.tueefgang_games
  for select to authenticated using (private.is_member(room_id));
create policy "members can read had questions" on public.tueefgang_played
  for select to authenticated using (private.is_member(room_id));

revoke execute on function
  public.tueefgang_lobby(uuid),
  public.tueefgang_start(uuid, text[], text[], text[]),
  public.tueefgang_pick(uuid, int, text),
  public.tueefgang_swap(uuid, int),
  public.tueefgang_next(uuid, int),
  public.tueefgang_snapshot(uuid)
from public, anon;

grant execute on function
  public.tueefgang_lobby(uuid),
  public.tueefgang_start(uuid, text[], text[], text[]),
  public.tueefgang_pick(uuid, int, text),
  public.tueefgang_swap(uuid, int),
  public.tueefgang_next(uuid, int),
  public.tueefgang_snapshot(uuid)
to authenticated;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
