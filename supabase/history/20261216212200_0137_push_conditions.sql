-- 20261216212200 0137_push_conditions
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-16
-- 0137 알림 · 휴대폰 알림의 조건을 다듬는다(오너 결정 12-16).
--
-- 왜: 0135까지 휴대폰으로 울리는 것은 「내가 볼 일」 13종뿐이었고, 경기 기록·수정·삭제와 매칭 확정은 알림 목록에만 남았다.
--     그런데 ① 코트에서 기록을 안 적고 헤어지면 아무도 모른 채 자동 확정 시각이 지나고, ② 매칭 없이 적는 개인 기록은
--     상대에게 알릴 길이 목록뿐이며, ③ 호스트가 마지막에 누르는 [최종 확정]은 참가자가 결과를 확인할 마지막 순간인데 조용했다.
--     반대로 매칭 보드는 한 번의 저장에 게임 1~4줄이 함께 들어가므로, 기록마다 울리면 폭탄이 된다.
--
-- 1) 경기 종료 `match_ended` — **경기 종료 + 1시간** 뒤 첫 점검(30분 주기)에 울린다(전에는 종료 즉시).
--    · 아무도 스코어를 넣지 않았으면(`hasScores: false`) 「경기가 끝났습니다. 오늘 경기 기록을 입력해 주세요.」
--      — 스코어 없는 매칭은 자동 확정도 되지 않으므로(0133) 이 한 줄이 기록의 마지막 넛지다.
--    · 이미 스코어가 있으면(`hasScores: true`) 지금처럼 자동 확정 시각(종료 + 24시간)을 알린다.
--    · 매칭마다 1번(`match_ended:<id>`) — 그 뒤에 스코어를 넣어도 다시 오지 않는다(보완 후보 그대로).
-- 2) 매칭 없이 적는 **개인 기록**(`match_id is null`)의 기록·수정·삭제(`game_recorded`·`game_updated`·`game_deleted`)는
--    이제 기기로도 울린다. 함께 친 회원에게 바로 닿아야 하는 일이다(남의 전적·레이팅이 바뀐다).
-- 3) 매칭 보드의 스코어 입력(`save_match_games`)은 **매칭당 첫 스코어 한 번만** 울린다 — 그 저장에만 payload
--    `firstScore: true`가 붙는다. 매칭 게임의 수정·삭제(`game_updated`·`game_deleted`, `match_id` 있음)는 알림 목록에만 남는다
--    (코트에서 함께 있는 사람들이 고치고 지우는 일이라 울릴 일이 아니다).
-- 4) 매칭 최종 확정 `match_confirmed`(호스트의 [최종 확정] · 자동 확정)도 울린다 — 매칭당 한 번(확정은 되돌릴 수 없다).
-- 5) 그래서 타입 단위 목록 `is_push_type`은 17종이 되고, **그 타입의 알림 한 건이 정말 울릴 일인지**는 새 함수
--    `is_push_notification(type, match_id, payload)`가 정한다 — `get_push_jobs`(발송 라우트)와 트리거가 함께 읽는다.
--    앱 거울은 `src/lib/notifications/push.ts`의 `PUSH_TYPES`(17종) + `isPushNotification`(`push.test.ts`가 이 파일과 대조한다).
--
-- 배포 순서: DB 먼저(더하기만 하는 변경 — 타입 CHECK는 그대로, 함수 본문 교체와 새 함수뿐). 옛 앱은 새 조건의 알림을
-- 목록에 그대로 그리고, 휴대폰 발송은 앱의 `isPushType`이 걸러 건너뛴다(구 버전 앱이 떠 있는 동안은 13종만 울린다).
-- 정확한 알림 목록(언제·누구에게·휴대폰 여부)은 `docs/notifications.md`.

-- ─── 1. 타입 단위 목록 — 17종 ────────────────────────────────────────────────
create or replace function public.is_push_type(p_type text)
returns boolean
language sql immutable
set search_path = public
as $$
    select p_type in (
        'message_received', 'post_commented', 'match_commented',
        'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
        'match_tomorrow', 'match_settlement', 'match_deleted',
        'match_updated', 'match_ended', 'match_confirmed',
        'game_recorded', 'game_updated', 'game_deleted');
$$;
revoke all on function public.is_push_type(text) from public, anon, authenticated;

-- ─── 2. 알림 한 건 단위 — 이 알림이 기기로 울릴 일인가 ───────────────────────
-- 타입이 대상이어도 매칭에 속한 경기 기록은 첫 스코어(`firstScore: true`)에만, 매칭 게임의 수정·삭제는 울리지 않는다.
-- 매칭이 없는(개인 기록) 알림은 그대로 울린다. payload가 없거나 모양이 달라도 예외 없이 답한다(`@>`는 없는 키를 false로 본다).
create or replace function public.is_push_notification(p_type text, p_match_id uuid, p_payload jsonb)
returns boolean
language sql immutable
set search_path = public
as $$
    select case
        when not public.is_push_type(p_type) then false
        when p_match_id is null then true
        when p_type = 'game_recorded' then coalesce(p_payload @> '{"firstScore": true}'::jsonb, false)
        when p_type in ('game_updated', 'game_deleted') then false
        else true
    end;
$$;
revoke all on function public.is_push_notification(text, uuid, jsonb) from public, anon, authenticated;

-- ─── 3. 발송할 일감 — 행 단위 조건을 더한다(나머지는 0129 그대로) ────────────
create or replace function public.get_push_jobs(p_ids uuid[])
returns table (
    notification_id uuid, user_id uuid, type text, payload jsonb,
    match_id uuid, game_id uuid, actor_user_id uuid, created_at timestamptz,
    subscriptions jsonb
)
language sql stable security definer
set search_path = public
as $$
    select n.id, n.user_id, n.type, n.payload, n.match_id, n.game_id, n.actor_user_id, n.created_at,
           s.subs
    from public.notifications n
    cross join lateral (
        select jsonb_agg(jsonb_build_object('endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth', ps.auth)
                         order by ps.updated_at desc) as subs
        from public.push_subscriptions ps
        where ps.user_id = n.user_id
    ) s
    where n.id = any (p_ids[1:500])
      and n.read_at is null
      and public.is_push_notification(n.type, n.match_id, n.payload)
      and public.is_active_member(n.user_id)
      and s.subs is not null
    order by n.created_at;
$$;
revoke all on function public.get_push_jobs(uuid[]) from public, anon, authenticated;
grant execute on function public.get_push_jobs(uuid[]) to service_role;

-- ─── 4. 알림 → 발송 라우트 — 같은 행 단위 조건(나머지는 0129 그대로) ─────────
create or replace function public.queue_push_dispatch()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
    v_ids uuid[];
    v_url text;
    v_secret text;
begin
    begin
        select array_agg(n.id) into v_ids
        from new_rows n
        where public.is_push_notification(n.type, n.match_id, n.payload)
          and exists (select 1 from public.push_subscriptions s where s.user_id = n.user_id);
        if v_ids is null then return null; end if;

        select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_dispatch_url';
        select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_dispatch_secret';
        if v_url is null or v_secret is null then return null; end if;   -- 이 환경은 아직 푸시를 켜지 않았다

        perform net.http_post(
            url := v_url,
            body := jsonb_build_object('ids', to_jsonb(v_ids)),
            headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
            timeout_milliseconds := 5000);
    exception when others then
        raise warning 'push dispatch skipped: %', sqlerrm;   -- 알림은 그대로 간다
    end;
    return null;
end;
$$;
revoke all on function public.queue_push_dispatch() from public, anon, authenticated;

-- ─── 5. 예약 작업 — 「경기 종료」는 종료 + 1시간 뒤, 스코어 유무를 함께 ──────
create or replace function public.run_match_jobs()
returns void language plpgsql security definer set search_path = public as $$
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

    -- 경기 종료(0137) — 끝나고 1시간 뒤 첫 점검에 참가 회원 전원에게 1번. 스코어가 아직 없으면 「오늘 기록을 입력해 주세요」
    for r in
        select m.id,
               exists (select 1 from public.games g where g.match_id = m.id and jsonb_array_length(g.sets) > 0) as has_scores
        from public.matches m
        where m.confirmed_at is null
          and public.match_end_at(m) + interval '1 hour' <= now()
          and public.match_auto_confirm_at(m) > now()
    loop
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = r.id),
            'match_ended', r.id, null, null, jsonb_build_object('hasScores', r.has_scores),
            format('match_ended:%s', r.id));
    end loop;

    -- 자동 확정 — 경기 종료 + 24시간(0133, 점수 있는 게임이 있을 때만, 예정 게임은 지운다)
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

-- ─── 6. 매칭 보드 저장 — 그 매칭의 첫 스코어에만 `firstScore` (나머지는 0116 그대로) ──
create or replace function public.save_match_games(p_match_id uuid, p_upserts jsonb, p_deletes uuid[] default '{}'::uuid[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_doubles boolean;
    v_had_scores boolean;
    v_game public.games;
    r jsonb;
    v_id uuid;
    v_version timestamptz;
    v_sets jsonb;
    v_ids uuid[];
    v_prev uuid[];
    v_prev_rows jsonb;
    v_all uuid[] := '{}'::uuid[];
    v_rows jsonb := '[]'::jsonb;
    v_recorded boolean := false;
    v_updated boolean := false;
    v_before jsonb;
    v_after jsonb;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    if not public.is_active_member(v_uid) then raise exception 'not_active_member'; end if;
    select * into v_match from public.matches where id = p_match_id for update;
    if not found then raise exception 'match_not_found'; end if;
    if v_match.confirmed_at is not null then raise exception 'match_confirmed'; end if;
    if not exists (select 1 from public.match_members where match_id = p_match_id and user_id = v_uid) then
        raise exception 'not_match_member';
    end if;
    if p_upserts is null or jsonb_typeof(p_upserts) <> 'array' then raise exception 'invalid_players'; end if;
    v_doubles := v_match.match_type <> 'singles';
    -- 이 저장 전에 스코어가 있던 게임이 있었나 — 없었다면 이번 기록이 「첫 스코어」다(휴대폰 알림은 매칭당 그 한 번)
    v_had_scores := exists (select 1 from public.games g where g.match_id = p_match_id and jsonb_array_length(g.sets) > 0);

    for v_id in select unnest(coalesce(p_deletes, '{}'::uuid[])) loop
        select * into v_game from public.games where id = v_id and match_id = p_match_id for update;
        if not found then raise exception 'game_not_found'; end if;
        v_all := v_all || public.game_member_ids(v_id);
        if jsonb_array_length(v_game.sets) > 0 then
            v_updated := true;
            perform public.log_game_edit(v_game, 'delete', public.game_snapshot(v_id), null, v_uid);
        end if;
        delete from public.games where id = v_id;
    end loop;

    for r in select value from jsonb_array_elements(p_upserts) loop
        v_sets := public.normalize_game_sets(coalesce(r->'sets', '[]'::jsonb), v_doubles, true);
        v_before := null;
        v_prev := '{}'::uuid[];
        v_prev_rows := null;
        if r->>'id' is null then
            insert into public.games (match_id, created_by, match_type, played_at, played_time, surface, court_name, sets)
            values (p_match_id, v_uid, v_match.match_type, v_match.played_at, v_match.played_time, v_match.surface,
                    v_match.court_name, v_sets)
            returning id, created_at into v_id, v_version;
            if jsonb_array_length(v_sets) > 0 then v_recorded := true; end if;
        else
            select * into v_game from public.games where id = (r->>'id')::uuid and match_id = p_match_id for update;
            if not found then raise exception 'game_not_found'; end if;
            if r->>'version' is null or coalesce(v_game.updated_at, v_game.created_at) <> (r->>'version')::timestamptz then
                raise exception 'game_conflict';
            end if;
            v_prev := public.game_member_ids(v_game.id);   -- 원래 이 게임에 있던 회원 — 떠났어도 남겨 둘 수 있다
            -- 그 회원들의 스냅샷 — 탈퇴한 사람은 이 값으로 다시 넣는다(0116)
            select jsonb_object_agg(gp.user_id::text, jsonb_build_object('name', gp.name, 'hand', gp.hand, 'ntrp', gp.ntrp))
            into v_prev_rows
            from public.game_players gp where gp.game_id = v_game.id and gp.user_id is not null;
            v_all := v_all || v_prev;
            if jsonb_array_length(v_game.sets) = 0 and jsonb_array_length(v_sets) > 0 then v_recorded := true;
            elsif v_game.sets is distinct from v_sets then v_updated := true;
            end if;
            if jsonb_array_length(v_game.sets) > 0 then v_before := public.game_snapshot(v_game.id); end if;
            update public.games set sets = v_sets, updated_by = v_uid, updated_at = now() where id = v_game.id
            returning updated_at into v_version;
            delete from public.game_players where game_id = v_game.id;
            v_id := v_game.id;
        end if;
        v_ids := public.insert_game_players(v_id, v_doubles, r->'players', v_prev_rows);
        if exists (select 1 from unnest(v_ids) u
                   where u <> all(v_prev)
                     and not exists (select 1 from public.match_members mm where mm.match_id = p_match_id and mm.user_id = u)) then
            raise exception 'player_not_member';
        end if;
        if v_before is not null then
            v_after := public.game_snapshot(v_id);
            if v_before is distinct from v_after then
                perform public.log_game_edit(v_game, 'edit', v_before, v_after, v_uid);
            end if;
        end if;
        v_all := v_all || v_ids;
        v_rows := v_rows || jsonb_build_array(jsonb_build_object('id', v_id, 'version', v_version));
    end loop;

    if v_recorded or v_updated then
        perform public.send_notifications(
            (select coalesce(array_agg(user_id), '{}'::uuid[]) from public.match_members where match_id = p_match_id),
            case when v_recorded then 'game_recorded' else 'game_updated' end, p_match_id, null, v_uid,
            case when v_recorded and not v_had_scores then jsonb_build_object('firstScore', true) else '{}'::jsonb end);
    end if;
    return jsonb_build_object('memberIds', to_jsonb(array(select distinct unnest(v_all))), 'rows', v_rows);
end;
$$;
