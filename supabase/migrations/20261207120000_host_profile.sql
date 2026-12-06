-- The host can always change their own name and avatar in the lobby: they are
-- the one who frees everyone else.

create or replace function public.set_profile(p_room_id uuid, p_name text, p_avatar text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_name text;
begin
  if p_name is null then
    update public.players set avatar = p_avatar
    where room_id = p_room_id and user_id = auth.uid() and avatar is null;
    if found then
      perform private.touch(p_room_id);
    end if;
    return;
  end if;

  v_name := private.clean_name(p_name);
  if v_room.status <> 'lobby' then
    raise exception 'wrong_phase';
  end if;
  if v_room.host_id <> auth.uid()
     and (select locked from public.players
          where room_id = p_room_id and user_id = auth.uid()) then
    raise exception 'profile_locked';
  end if;
  if exists (select 1 from public.players
             where room_id = p_room_id and user_id <> auth.uid()
               and lower(name) = lower(v_name)) then
    raise exception 'name_taken';
  end if;
  update public.players set name = v_name, avatar = p_avatar
  where room_id = p_room_id and user_id = auth.uid();
  perform private.touch(p_room_id);
end $$;
