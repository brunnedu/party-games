-- One room, one evening: in the lobby the host can pick another game, and
-- everyone can rename themselves. Players, seats and the invite stay.

-- Whatever an earlier game left in the room. Each game's "player left"
-- trigger looks for its own game row and would otherwise act on a stale one
-- while another game is running. Settings, and the rows that hang off a game
-- row, stay: the next start of that game clears them.
create function private.clear_game_rows(p_room_id uuid) returns void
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
end $$;

-- The host picks the next game. Only in the lobby, and only a game the people
-- in the room can play (too few is fine: the lobby asks for more).
create function public.change_game(p_room_id uuid, p_game_type text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_max  int;
begin
  if v_room.host_id <> auth.uid() then
    raise exception 'not_host';
  end if;
  if v_room.status <> 'lobby' then
    raise exception 'wrong_phase';
  end if;
  select max_players into v_max from public.game_types where id = p_game_type;
  if not found then
    raise exception 'unknown_game';
  end if;
  if v_room.game_type = p_game_type then
    return;
  end if;
  if (select count(*) from public.players where room_id = p_room_id) > v_max then
    raise exception 'too_many_players';
  end if;

  perform private.clear_game_rows(p_room_id);
  update public.rooms set game_type = p_game_type, open_to_join = false
  where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Changes one's own name, in the lobby only: running games keep names in
-- their own state.
create function public.rename_player(p_room_id uuid, p_name text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_name text := private.clean_name(p_name);
begin
  if v_room.status <> 'lobby' then
    raise exception 'wrong_phase';
  end if;
  if exists (select 1 from public.players
             where room_id = p_room_id and user_id <> auth.uid()
               and lower(name) = lower(v_name)) then
    raise exception 'name_taken';
  end if;
  update public.players set name = v_name
  where room_id = p_room_id and user_id = auth.uid();
  perform private.touch(p_room_id);
end $$;

revoke execute on function
  public.change_game(uuid, text),
  public.rename_player(uuid, text)
from public, anon;
grant execute on function
  public.change_game(uuid, text),
  public.rename_player(uuid, text)
to authenticated;

revoke execute on function private.clear_game_rows(uuid) from public, anon, authenticated;
