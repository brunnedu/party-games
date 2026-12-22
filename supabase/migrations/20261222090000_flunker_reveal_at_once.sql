-- "Flunker": the whole result shows at once, the true answer on top and the
-- fakes with the most votes first. The points count straight away, and the
-- host no longer reveals card by card.

-- A reveal that is only half shown is finished first.
do $$
declare
  v_room uuid;
begin
  for v_room in
    select room_id from public.flunker_games
    where phase = 'reveal' and revealed < jsonb_array_length(cards)
  loop
    update public.flunker_games set revealed = jsonb_array_length(cards)
    where room_id = v_room;
    perform private.flunker_apply_round(v_room);
    perform private.touch(v_room);
  end loop;
end $$;

drop function public.flunker_reveal(uuid, int, int);

-- Works out the points and counts them, and the order the cards are listed in.
create or replace function private.flunker_open_reveal(p_room_id uuid) returns void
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
  select array_agg(c.i order by (c.kind = 'real') desc, coalesce(v.n, 0) desc, random())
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
    revealed = jsonb_array_length(v_game.cards),
    result = jsonb_build_object('gains', v_gains, 'fact', q.fact, 'source', q.source)
  where room_id = p_room_id;
  perform private.flunker_apply_round(p_room_id);
  -- Newcomers can join between rounds.
  update public.rooms set open_to_join = true where id = p_room_id;
end $$;

-- See 20261128000100_lock_down_private.sql.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
