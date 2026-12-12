-- "Doppelagent": a clue that is said aloud no longer has to be marked in the
-- app. The other player just guesses.

create or replace function public.doppelagent_guess(
  p_room_id uuid, p_step int, p_position int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game   public.doppelagent_games := private.doppelagent_action(
             p_room_id, p_step, array['clue', 'guess', 'sudden_death']);
  v_me     int := array_position(v_game.player_ids, auth.uid());
  v_other  int := 3 - array_position(v_game.player_ids, auth.uid());
  v_sudden boolean := v_game.phase = 'sudden_death';
  v_key    text[];
  v_result text;
  v_giver  uuid;
begin
  -- A clue said aloud needs no tap: the first guess stands for it. Before the
  -- first clue, whoever guesses shows that the other one gave it.
  if v_game.phase = 'clue' then
    v_giver := v_game.player_ids[v_other];
    if coalesce(v_game.giver, v_giver) <> v_giver or v_game.done[v_other] then
      raise exception 'wrong_role';
    end if;
    insert into public.doppelagent_clues (room_id, turn_no, giver)
    values (p_room_id, v_game.turns - v_game.turns_left + 1, v_giver);
    update public.doppelagent_games set phase = 'guess', giver = v_giver
    where room_id = p_room_id;
    v_game.phase := 'guess';
    v_game.giver := v_giver;
  end if;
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
