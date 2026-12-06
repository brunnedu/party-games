-- Wer bin ich? Everyone gets a character from someone else and sees all of
-- them except their own. Questions are asked out loud.

insert into public.game_types (id, min_players, max_players)
values ('wer-bin-ich', 2, 12);

create table public.werbinich_games (
  room_id    uuid primary key references public.rooms (id) on delete cascade,
  phase      text not null check (phase in ('writing', 'asking', 'result')),
  round_no   int not null,
  -- Tells one game from the next, e.g. for the notes kept on a phone.
  started_at timestamptz not null default now()
);
alter table public.werbinich_games enable row level security;
revoke all on public.werbinich_games from anon, authenticated;
grant select on public.werbinich_games to authenticated;
create policy "members can read" on public.werbinich_games
  for select to authenticated using (private.is_member(room_id));

-- Private: nobody may read their own character before they are done.
create table private.werbinich_entries (
  room_id    uuid not null references public.rooms (id) on delete cascade,
  player_id  uuid not null,
  character  text not null,
  author_id  uuid not null,
  -- "I have it", waiting for someone else to confirm.
  claimed_at timestamptz,
  -- When they were done; for the solved, the time of the claim.
  done_at    timestamptz,
  outcome    text check (outcome in ('solved', 'gave_up')),
  primary key (room_id, player_id)
);
alter table private.werbinich_entries enable row level security;

create table private.werbinich_scores (
  room_id   uuid not null references public.rooms (id) on delete cascade,
  player_id uuid not null,
  score     int not null default 0,
  primary key (room_id, player_id)
);
alter table private.werbinich_scores enable row level security;

-- One point for every player ranked below you; only the solved score.
create function private.werbinich_finish(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  insert into private.werbinich_scores as s (room_id, player_id, score)
  select p_room_id, e.player_id,
         case when e.outcome = 'solved' then
           (select count(*) from private.werbinich_entries o
            where o.room_id = p_room_id and o.player_id <> e.player_id
              and (o.outcome is distinct from 'solved' or o.done_at > e.done_at))
         else 0 end
  from private.werbinich_entries e where e.room_id = p_room_id
  on conflict (room_id, player_id) do update set score = s.score + excluded.score;
  update public.werbinich_games set phase = 'result' where room_id = p_room_id;
end $$;

-- The round ends once nobody with a character is still guessing.
create function private.werbinich_check_done(p_room_id uuid) returns void
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.werbinich_games
             where room_id = p_room_id and phase = 'asking')
     and not exists (select 1 from private.werbinich_entries
                     where room_id = p_room_id and outcome is null) then
    perform private.werbinich_finish(p_room_id);
  end if;
end $$;

-- Common checks. p_round_no guards against stale or double clicks.
create function private.werbinich_action(
  p_room_id uuid, p_round_no int, p_phases text[], p_host_only boolean)
returns public.werbinich_games
language plpgsql set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
  v_game public.werbinich_games;
begin
  select * into v_game from public.werbinich_games where room_id = p_room_id;
  if not found or v_room.status <> 'playing'
     or v_game.round_no is distinct from p_round_no
     or v_game.phase <> all (p_phases) then
    raise exception 'wrong_phase';
  end if;
  if p_host_only and v_room.host_id <> auth.uid() then
    raise exception 'not_host';
  end if;
  return v_game;
end $$;

create function public.werbinich_start(p_room_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms := private.lock_room(p_room_id);
begin
  if v_room.host_id <> auth.uid() then
    raise exception 'not_host';
  end if;
  if v_room.status <> 'lobby' or v_room.game_type <> 'wer-bin-ich' then
    raise exception 'wrong_phase';
  end if;
  if (select count(*) from public.players where room_id = p_room_id) < 2 then
    raise exception 'not_enough_players';
  end if;
  delete from public.werbinich_games    where room_id = p_room_id;
  delete from private.werbinich_entries where room_id = p_room_id;
  delete from private.werbinich_scores  where room_id = p_room_id;
  insert into public.werbinich_games (room_id, phase, round_no)
  values (p_room_id, 'writing', 1);
  update public.rooms set status = 'playing', open_to_join = true where id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- Gives or changes someone else's character. p_before is what the writer saw
-- there (null: nothing), so that two writers don't overwrite each other.
create function public.werbinich_set(
  p_room_id uuid, p_round_no int, p_player_id uuid, p_character text, p_before text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_game public.werbinich_games := private.werbinich_action(
           p_room_id, p_round_no, array['writing', 'asking'], false);
  v_character text := btrim(coalesce(p_character, ''));
  v_current text;
begin
  if p_player_id = auth.uid() or not exists (
       select 1 from public.players where room_id = p_room_id and user_id = p_player_id) then
    raise exception 'wrong_role';
  end if;
  if char_length(v_character) not between 1 and 60 then
    raise exception 'werbinich_invalid';
  end if;
  select character into v_current from private.werbinich_entries
  where room_id = p_room_id and player_id = p_player_id;
  -- Once the questions have started, a character is final.
  if v_game.phase = 'asking' and v_current is not null then
    raise exception 'werbinich_changed';
  end if;
  if v_current is distinct from p_before then
    raise exception 'werbinich_changed';
  end if;
  insert into private.werbinich_entries (room_id, player_id, character, author_id)
  values (p_room_id, p_player_id, v_character, auth.uid())
  on conflict (room_id, player_id)
  do update set character = excluded.character, author_id = excluded.author_id;
  perform private.touch(p_room_id);
end $$;

create function public.werbinich_remove(p_room_id uuid, p_round_no int, p_player_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['writing'], false);
  if p_player_id = auth.uid() then
    raise exception 'wrong_role';
  end if;
  delete from private.werbinich_entries
  where room_id = p_room_id and player_id = p_player_id;
  perform private.touch(p_room_id);
end $$;

create function public.werbinich_begin(p_room_id uuid, p_round_no int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['writing'], true);
  if exists (select 1 from public.players p
             where p.room_id = p_room_id and not exists (
               select 1 from private.werbinich_entries e
               where e.room_id = p_room_id and e.player_id = p.user_id)) then
    raise exception 'werbinich_missing';
  end if;
  update public.werbinich_games set phase = 'asking' where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- "I have it" (or taking that back).
create function public.werbinich_claim(p_room_id uuid, p_round_no int, p_claim boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['asking'], false);
  update private.werbinich_entries
  set claimed_at = case when p_claim then coalesce(claimed_at, clock_timestamp()) end
  where room_id = p_room_id and player_id = auth.uid() and outcome is null;
  if not found then
    raise exception 'wrong_role';
  end if;
  perform private.touch(p_room_id);
end $$;

-- Anyone else confirms or rejects a claim.
create function public.werbinich_judge(
  p_room_id uuid, p_round_no int, p_player_id uuid, p_correct boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['asking'], false);
  if p_player_id = auth.uid() then
    raise exception 'wrong_role';
  end if;
  update private.werbinich_entries
  set outcome = case when p_correct then 'solved' end,
      done_at = case when p_correct then claimed_at end,
      claimed_at = case when p_correct then claimed_at end
  where room_id = p_room_id and player_id = p_player_id
    and outcome is null and claimed_at is not null;
  if not found then
    raise exception 'werbinich_changed';
  end if;
  perform private.werbinich_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

create function public.werbinich_give_up(p_room_id uuid, p_round_no int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['asking'], false);
  update private.werbinich_entries
  set outcome = 'gave_up', done_at = clock_timestamp(), claimed_at = null
  where room_id = p_room_id and player_id = auth.uid() and outcome is null;
  if not found then
    raise exception 'wrong_role';
  end if;
  perform private.werbinich_check_done(p_room_id);
  perform private.touch(p_room_id);
end $$;

create function public.werbinich_end_round(p_room_id uuid, p_round_no int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['asking'], true);
  perform private.werbinich_finish(p_room_id);
  perform private.touch(p_room_id);
end $$;

create function public.werbinich_next_round(p_room_id uuid, p_round_no int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.werbinich_action(p_room_id, p_round_no, array['result'], true);
  delete from private.werbinich_entries where room_id = p_room_id;
  update public.werbinich_games set phase = 'writing', round_no = round_no + 1
  where room_id = p_room_id;
  perform private.touch(p_room_id);
end $$;

-- What the caller may see: their own character only once they are done.
create function public.werbinich_snapshot(p_room_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'game', to_jsonb(g),
    'entries', coalesce((
      select jsonb_agg(jsonb_build_object(
          'player_id', e.player_id,
          'author_id', e.author_id,
          'character', case when e.player_id <> auth.uid() or e.outcome is not null
                            or g.phase = 'result' then e.character end,
          'claimed', e.claimed_at is not null,
          'outcome', e.outcome)
        -- The finishing order: solved first, by time.
        order by (e.outcome = 'solved') desc nulls last, e.done_at, e.player_id)
      from private.werbinich_entries e where e.room_id = p_room_id), '[]'::jsonb),
    'scores', coalesce((
      select jsonb_object_agg(s.player_id, s.score)
      from private.werbinich_scores s where s.room_id = p_room_id), '{}'::jsonb))
  from public.werbinich_games g
  where g.room_id = p_room_id and private.is_member(p_room_id)
$$;

-- Someone who leaves drops out of the round; characters they wrote stay.
create function private.werbinich_player_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.werbinich_games where room_id = old.room_id) then
    delete from private.werbinich_entries
    where room_id = old.room_id and player_id = old.user_id;
    perform private.werbinich_check_done(old.room_id);
  end if;
  return old;
end $$;
create trigger werbinich_player_removed after delete on public.players
  for each row execute function private.werbinich_player_removed();

-- A new game table has to be cleared when the host switches games.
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
end $$;

revoke execute on function
  public.werbinich_start(uuid),
  public.werbinich_set(uuid, int, uuid, text, text),
  public.werbinich_remove(uuid, int, uuid),
  public.werbinich_begin(uuid, int),
  public.werbinich_claim(uuid, int, boolean),
  public.werbinich_judge(uuid, int, uuid, boolean),
  public.werbinich_give_up(uuid, int),
  public.werbinich_end_round(uuid, int),
  public.werbinich_next_round(uuid, int),
  public.werbinich_snapshot(uuid)
from public, anon;
grant execute on function
  public.werbinich_start(uuid),
  public.werbinich_set(uuid, int, uuid, text, text),
  public.werbinich_remove(uuid, int, uuid),
  public.werbinich_begin(uuid, int),
  public.werbinich_claim(uuid, int, boolean),
  public.werbinich_judge(uuid, int, uuid, boolean),
  public.werbinich_give_up(uuid, int),
  public.werbinich_end_round(uuid, int),
  public.werbinich_next_round(uuid, int),
  public.werbinich_snapshot(uuid)
to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid) to authenticated;
