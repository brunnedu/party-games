-- "Gschmackssach": the host chooses whether 3 or 5 things are ranked per topic
-- (with 3, the topic's first 3), and there is a 4th topic set, "n" (annoyances).

alter table public.gschmackssach_settings
  add column size int not null default 5 check (size in (3, 5));
alter table public.gschmackssach_games
  add column size int not null default 5 check (size in (3, 5));

create function public.gschmackssach_set_size(p_room_id uuid, p_size int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'gschmackssach' then
    raise exception 'wrong_phase';
  end if;
  if p_size is null or p_size not in (3, 5) then
    raise exception 'invalid_action';
  end if;
  insert into public.gschmackssach_settings (room_id, sets, size)
  values (p_room_id, private.gschmackssach_sets(p_room_id), p_size)
  on conflict (room_id) do update set size = excluded.size;
  perform private.touch(p_room_id);
end $$;

create or replace function public.gschmackssach_set_sets(p_room_id uuid, p_sets text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  perform private.require_host(p_room_id);
  if v_room.status <> 'lobby' or v_room.game_type <> 'gschmackssach' then
    raise exception 'wrong_phase';
  end if;
  -- 1 to 4 of the known sets, each once.
  if coalesce(cardinality(p_sets), 0) = 0
     or (select count(distinct s) from unnest(p_sets) s
         where s in ('k', 'p', 'd', 'n')) <> cardinality(p_sets) then
    raise exception 'invalid_action';
  end if;
  insert into public.gschmackssach_settings (room_id, sets)
  values (p_room_id, p_sets)
  on conflict (room_id) do update set sets = excluded.sets;
  perform private.touch(p_room_id);
end $$;

create or replace function public.gschmackssach_lobby(p_room_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_member(p_room_id) then
    return null;
  end if;
  return jsonb_build_object(
    'sets', to_jsonb(private.gschmackssach_sets(p_room_id)),
    'size', coalesce((select size from public.gschmackssach_settings
                      where room_id = p_room_id), 5),
    'played', (select coalesce(jsonb_agg(topic_id), '[]')
               from public.gschmackssach_played where room_id = p_room_id));
end $$;

create or replace function public.gschmackssach_start(p_room_id uuid, p_deck text[])
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room    public.rooms := private.lock_room(p_room_id);
  v_sets    text[] := private.gschmackssach_sets(p_room_id);
  v_players uuid[];
  v_step    int;
  v_size    int := coalesce(
    (select size from public.gschmackssach_settings where room_id = p_room_id), 5);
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
         where t ~ '^[kpdn][0-9]{1,3}$' and left(t, 1) = any (v_sets))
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
    (room_id, phase, step, player_ids, deck, subject_id, size)
  values (p_room_id, 'ranking', v_step, v_players, p_deck, v_players[1], v_size);

  update public.rooms set status = 'playing', open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

create or replace function public.gschmackssach_rank(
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
  -- All 5 things, or the first 3 of the topic, as the game was started.
  if cardinality(p_ranking) is distinct from v_game.size
     or (select count(distinct x) from unnest(p_ranking) x
         where x between 0 and v_game.size - 1) <> v_game.size then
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

revoke execute on function public.gschmackssach_set_size(uuid, int)
from public, anon;
grant execute on function public.gschmackssach_set_size(uuid, int)
to authenticated;
