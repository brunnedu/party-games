-- Avatars, and one identity per evening: name and avatar are free until the
-- room's next game starts, then fixed. The host can free one person again, and
-- leaving and coming back brings the same name and avatar.

alter table public.players
  -- animal.background.eyes.mouth.glasses.hat.neck, drawn by the app.
  add column avatar text
    check (avatar ~ '^[a-z0-9]{1,16}(\.[a-z0-9]{1,16}){6}$'),
  add column locked boolean not null default false;

-- Who left a room with a fixed identity.
create table private.room_profiles (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null,
  name    text not null,
  avatar  text,
  primary key (room_id, user_id)
);
alter table private.room_profiles enable row level security;
revoke all on private.room_profiles from anon, authenticated;

create function private.lock_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.players set locked = true
  where room_id = new.id and not locked;
  return null;
end $$;

create trigger lock_profiles
after update of status on public.rooms
for each row
when (new.status = 'playing' and old.status is distinct from 'playing')
execute function private.lock_profiles();

create function private.keep_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Not while the room itself is being deleted.
  if old.locked
     and exists (select 1 from public.rooms where id = old.room_id) then
    insert into private.room_profiles (room_id, user_id, name, avatar)
    values (old.room_id, old.user_id, old.name, old.avatar)
    on conflict (room_id, user_id)
    do update set name = excluded.name, avatar = excluded.avatar;
  end if;
  return old;
end $$;

create trigger keep_profile
before delete on public.players
for each row execute function private.keep_profile();

create function private.restore_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_profile private.room_profiles;
begin
  delete from private.room_profiles
  where room_id = new.room_id and user_id = new.user_id
  returning * into v_profile;
  if v_profile.user_id is null then
    return new;
  end if;
  new.avatar := v_profile.avatar;
  -- If someone else has the old name by now, this person stays free to choose.
  if not exists (select 1 from public.players
                 where room_id = new.room_id
                   and lower(name) = lower(v_profile.name)) then
    new.name := v_profile.name;
    new.locked := true;
  end if;
  return new;
end $$;

create trigger restore_profile
before insert on public.players
for each row execute function private.restore_profile();

-- With a name: changes one's own name and avatar, in the lobby, while free.
-- Without: gives oneself a first avatar, at any time (joining a running game).
create function public.set_profile(p_room_id uuid, p_name text, p_avatar text)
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
  if (select locked from public.players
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

-- The host frees one person until the next game starts.
create function public.unlock_player(p_room_id uuid, p_user_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  if v_room.host_id <> auth.uid() then
    raise exception 'not_host';
  end if;
  update public.players set locked = false
  where room_id = p_room_id and user_id = p_user_id;
  perform private.touch(p_room_id);
end $$;

-- Replaced by set_profile, which respects the lock.
drop function public.rename_player(uuid, text);

create or replace function public.room_snapshot(p_code text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'room', jsonb_build_object(
      'id', r.id, 'code', r.code, 'game_type', r.game_type,
      'status', r.status, 'host_id', r.host_id, 'version', r.version),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'user_id', p.user_id, 'name', p.name,
               'seat_order', p.seat_order, 'avatar', p.avatar,
               'locked', p.locked) order by p.seat_order), '[]'::jsonb)
      from public.players p where p.room_id = r.id)
  )
  from public.rooms r
  where r.code = upper(btrim(p_code))
$$;

revoke execute on function
  public.set_profile(uuid, text, text),
  public.unlock_player(uuid, uuid)
from public, anon;
grant execute on function
  public.set_profile(uuid, text, text),
  public.unlock_player(uuid, uuid)
to authenticated;

revoke execute on function
  private.lock_profiles(), private.keep_profile(), private.restore_profile()
from public, anon, authenticated;
