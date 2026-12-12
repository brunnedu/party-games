-- "Gschmackssach": the set "n" (annoyances) is gone again. A room that had
-- chosen it keeps its other sets, or falls back to "k".

update public.gschmackssach_settings
set sets = case when sets = '{n}' then '{k}' else array_remove(sets, 'n') end
where 'n' = any (sets);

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
  -- 1 to 3 of the known sets, each once.
  if coalesce(cardinality(p_sets), 0) = 0
     or (select count(distinct s) from unnest(p_sets) s
         where s in ('k', 'p', 'd')) <> cardinality(p_sets) then
    raise exception 'invalid_action';
  end if;
  insert into public.gschmackssach_settings (room_id, sets)
  values (p_room_id, p_sets)
  on conflict (room_id) do update set sets = excluded.sets;
  perform private.touch(p_room_id);
end $$;
