-- Pi mal Duume, round two (feedback from the first group nights):
--   1. Bets stay secret until the result, so nobody can wait for the others
--      or copy them.
--   2. The lowest odds are always 2 to 1 (with an even number of guesses the
--      two middle ones used to pay 3 to 1).
--   3. Whoever wrote the winning guess gets twice its odds instead of a flat 3.

drop policy "members can read bets" on public.pimal_bets;
create policy "players can read their own bets, all after the betting"
on public.pimal_bets
for select to authenticated
using (
  private.is_member(room_id)
  and (
    player_id = auth.uid()
    or exists (select 1 from public.pimal_games g
               where g.room_id = pimal_bets.room_id and g.phase <> 'betting')
  )
);

-- Lines up the guesses and opens the betting.
create or replace function private.pimal_open_betting(p_room_id uuid) returns void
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
  -- even number of guesses the middle stays empty and the two next to it pay 2.
  select coalesce(jsonb_agg(jsonb_build_object(
           'value', value,
           'odds', least(2 + abs(2 * i - (n - 1)) / 2, 5),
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
create or replace function private.pimal_resolve(p_room_id uuid) returns void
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
    -- Twice the odds, in points, for whoever wrote the winning guess.
    select (a ->> 'id')::uuid as player_id, 2 * v_odds::bigint as bonus, 0::bigint as bets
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
