-- 20261210080144 0118_confirm_24h_final
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-10
-- 0118 — 경기 확정: 자동 확정 24시간 · 확정은 되돌릴 수 없다(오너 결정 12-10)
--
-- ① 자동 확정·잠금 = max(경기 종료, 마지막 스코어 기록·수정·삭제) + 24시간.
--    스코어가 바뀌면 24시간이 다시 시작된다(= 「24시간 동안 이의가 없으면 확정」). 늦게 적은 기록이 적자마자 잠기지 않는다.
--    (0099까지: 매칭 = 종료 + 7일, 매칭 밖 게임 = 경기 다음 날 + 7일)
-- ② 확정은 한 방향 — 호스트의 [확정 취소](set_match_confirmed false)와 기록자의 [확정 취소](set_game_locked false)를 닫는다.
--    확정을 풀면 수정·삭제가 다시 열려 이미 반영된 랭킹·레이팅이 뒤늦게 바뀐다.
--    시그니처는 그대로 둔다 — prod 마이그레이션이 코드 배포보다 먼저 들어가도 옛 화면이 깨지지 않는다(오류 한 줄만).
-- ③ 확정된 매칭은 명단도 잠긴다 — leave_match도 match_confirmed(내보내기·비회원 RPC는 이미 그렇다).

-- ─── 1. 헬퍼 ────────────────────────────────────────────────────────────────
-- 매칭의 자동 확정 시각 — 스코어 있는 게임의 마지막 변경, 수정 기록(삭제 포함)의 마지막 시각, 경기 종료 중 늦은 것 + 24시간.
-- 대진만 짠 예정 게임(sets = [])은 세지 않는다. greatest는 null을 건너뛴다.
create or replace function public.match_auto_confirm_at(m public.matches)
returns timestamptz language sql stable set search_path = public as $$
    select greatest(
        public.match_end_at(m),
        (select max(coalesce(g.updated_at, g.created_at)) from public.games g
          where g.match_id = m.id and jsonb_array_length(g.sets) > 0),
        (select max(e.created_at) from public.game_edits e where e.match_id = m.id)
    ) + interval '24 hours';
$$;
revoke all on function public.match_auto_confirm_at(public.matches) from public, anon, authenticated;

-- 게임의 종료 시각 — match_end_at과 같은 규칙(시각이 없으면 다음 날 00:00 KST, 있으면 시작 + 길이)
create or replace function public.game_end_at(g public.games)
returns timestamptz language sql stable set search_path = public as $$
    select case
        when g.played_time is null then ((g.played_at + 1)::timestamp) at time zone 'Asia/Seoul'
        else ((g.played_at + g.played_time) at time zone 'Asia/Seoul') + make_interval(mins => coalesce(g.duration_minutes, 0))
    end;
$$;
revoke all on function public.game_end_at(public.games) from public, anon, authenticated;

-- ─── 2. 예약 작업 — 24시간 규칙 ─────────────────────────────────────────────
create or replace function public.run_match_jobs()
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    r record;
    v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
    -- 전날 20:00 KST 이후 — 내일 매칭 참가자 전원(멱등 키로 1회)
    if extract(hour from now() at time zone 'Asia/Seoul') >= 20 then
        for r in select m.id from public.matches m where m.played_at = v_today + 1 and m.confirmed_at is null loop
            perform public.send_notifications(
                (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = r.id),
                'match_tomorrow', r.id, null, null, '{}'::jsonb, format('match_tomorrow:%s', r.id));
        end loop;
    end if;

    -- 경기가 시작된 매칭의 참가 신청은 사라진다(처리되지 않은 신청이 영영 남지 않게)
    delete from public.match_applications a using public.matches m
    where a.match_id = m.id and public.match_start_at(m) <= now();

    -- 자동 확정 — 경기가 끝나고 스코어가 24시간 동안 바뀌지 않은 매칭(점수 있는 게임이 있을 때만, 예정 게임은 지운다)
    for r in
        select m.id from public.matches m
        where m.confirmed_at is null
          and exists (select 1 from public.games g where g.match_id = m.id and jsonb_array_length(g.sets) > 0)
          and public.match_auto_confirm_at(m) <= now()
    loop
        delete from public.games where match_id = r.id and jsonb_array_length(sets) = 0;
        update public.matches set confirmed_at = now() where id = r.id;
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = r.id),
            'match_confirmed', r.id, null, null, jsonb_build_object('auto', true));
    end loop;

    -- 매칭 밖 게임 — 경기가 끝나고 스코어가 24시간 동안 바뀌지 않으면 잠근다
    update public.games g set locked_at = now()
    where g.match_id is null and g.locked_at is null
      and greatest(public.game_end_at(g), coalesce(g.updated_at, g.created_at)) + interval '24 hours' <= now();
end;
$$;
revoke all on function public.run_match_jobs() from public, anon, authenticated;

-- ─── 3. 확정은 되돌릴 수 없다 ───────────────────────────────────────────────
create or replace function public.set_match_confirmed(p_match_id uuid, p_confirmed boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.host_id <> v_uid then raise exception 'not_host'; end if;
    if v_match.confirmed_at is not null then
        if p_confirmed then return; end if;
        raise exception 'match_confirmed';   -- 확정 취소는 없다(0118)
    end if;
    if not p_confirmed then return; end if;
    if not exists (select 1 from public.games where match_id = p_match_id and jsonb_array_length(sets) > 0) then
        raise exception 'match_empty';
    end if;
    delete from public.games where match_id = p_match_id and jsonb_array_length(sets) = 0;
    delete from public.match_applications where match_id = p_match_id;
    update public.matches set confirmed_at = now() where id = p_match_id;
    perform public.send_notifications(
        (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = p_match_id),
        'match_confirmed', p_match_id, null, v_uid);
end;
$$;
revoke execute on function public.set_match_confirmed(uuid, boolean) from public, anon;
grant execute on function public.set_match_confirmed(uuid, boolean) to authenticated;

create or replace function public.set_game_locked(p_game_id uuid, p_locked boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_game public.games;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_game from public.games where id = p_game_id for update;
    if not found then raise exception 'game_not_found'; end if;
    if v_game.match_id is not null then raise exception 'game_in_match'; end if;
    if v_game.created_by <> v_uid then raise exception 'not_game_owner'; end if;
    if v_game.locked_at is not null then
        if p_locked then return; end if;
        raise exception 'game_locked';       -- 확정 취소는 없다(0118)
    end if;
    if p_locked then
        update public.games set locked_at = now() where id = p_game_id;
    end if;
end;
$$;
revoke execute on function public.set_game_locked(uuid, boolean) from public, anon;
grant execute on function public.set_game_locked(uuid, boolean) to authenticated;

-- ─── 4. 확정된 매칭은 명단도 잠긴다 ─────────────────────────────────────────
create or replace function public.leave_match(p_match_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.host_id = v_uid then raise exception 'host_cannot_leave'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    delete from public.match_members where match_id = p_match_id and user_id = v_uid;
    if found then
        perform public.send_notifications(array[v_match.host_id], 'match_left', p_match_id, null, v_uid);
    end if;
end;
$$;
revoke execute on function public.leave_match(uuid) from public, anon;
grant execute on function public.leave_match(uuid) to authenticated;
