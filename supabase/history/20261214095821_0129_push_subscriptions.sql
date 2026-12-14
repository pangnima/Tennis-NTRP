-- 20261214095821 0129_push_subscriptions
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-14
-- 0129 웹 푸시 구독 — PWA 2단계의 DB(오너 결정 12-14, ROADMAP 「PWA 2단계」 단계 1).
--
-- 왜: 앱을 열어 두지 않으면 새 쪽지·댓글·신청 결과를 모른다. 알림(`notifications`)은 이미 「일어난 일」을 한 곳에 쌓으므로,
--     그 INSERT를 기기로 흘려보내기만 하면 된다 — 새 사건 종류도, 새 문구 출처도 만들지 않는다(문구는 앱 `labels.ts` 그대로).
-- 흐름: notifications INSERT → 문장 단위 트리거(푸시 대상 타입 ∧ 구독이 있는 회원의 행만 골라)
--       → pg_net 비동기 POST(Vault `push_dispatch_url` + 비밀 헤더 `push_dispatch_secret`) → 앱 `/api/push/dispatch`
--       → service_role `get_push_jobs(ids)`로 알림 + 구독을 읽어 `web-push`로 보낸다 → 사라진 구독은 `prune_push_subscriptions`
-- 결정: ① 구독 = 기기 하나(브라우저가 준 endpoint 하나). **기기의 이름·종류는 받지 않는다**(개인정보처리방침 1조 — user agent 칸 없음)
--       ② 테이블은 **정책 0개** — 읽기·쓰기 모두 RPC(endpoint·키는 본인 화면에도 다시 보일 일이 없다)
--       ③ 같은 기기에서 다른 회원이 로그인해 켜면 그 endpoint는 **지금 회원의 것으로 옮긴다**(한 기기에 한 사람)
--       ④ Vault 두 칸이 없으면 트리거는 아무것도 하지 않는다 — 환경마다 오너가 넣는다(dev 먼저, prod는 출시일).
--          그래서 이 마이그레이션은 운영에 먼저 나가도 아무것도 울리지 않는다
--       ⑤ 트리거는 **알림을 절대 실패시키지 않는다** — 무엇이 잘못돼도 경고만 남기고 INSERT는 그대로 간다
--       ⑥ 「대화마다 안 읽은 알림 1건」(0119·0126·0127)이라 안 읽은 알림이 있으면 INSERT가 없어 **읽기 전까지 한 번만** 울린다
--       ⑦ 푸시 대상은 「나에게 온 일」 11종(오너 결정 12-14) — 앱 `lib/notifications/push.ts`의 `PUSH_TYPES`와 같은 표다(거울)

-- ─── 1. pg_net ───────────────────────────────────────────────────────────────
create extension if not exists pg_net with schema extensions;

-- ─── 2. 테이블 ───────────────────────────────────────────────────────────────
create table public.push_subscriptions (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null references public.users(id) on delete cascade,
    endpoint   text not null check (char_length(endpoint) between 12 and 1000 and endpoint ~ '^https://'),
    p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{40,200}=*$'),
    auth       text not null check (auth ~ '^[A-Za-z0-9_-]{8,100}=*$'),
    created_at timestamptz not null default clock_timestamp(),
    updated_at timestamptz not null default clock_timestamp(),   -- 켠 순서 = 「최근 10개」의 기준
    constraint push_subscriptions_endpoint_key unique (endpoint)
);
comment on table public.push_subscriptions is
    '웹 푸시 구독(0129) — 알림을 켠 기기 하나 = 한 행. 기기 이름·종류는 받지 않는다. 정책 0개 — 읽기·쓰기 모두 RPC.';
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- ─── 3. 푸시로 보내는 알림 타입(오너 결정 12-14 — 11종) ─────────────────────
-- 종(앱 안 알림)에는 17종 그대로. 경기 기록·수정·삭제 · 참가 · 나감 · 확정은 종에만(코트에서 함께 있을 때 생기는 일)
create or replace function public.is_push_type(p_type text)
returns boolean
language sql immutable
set search_path = public
as $$
    select p_type in (
        'message_received', 'post_commented', 'match_commented',
        'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_added',
        'match_tomorrow', 'match_settlement', 'match_deleted');
$$;
revoke all on function public.is_push_type(text) from public, anon, authenticated;

-- ─── 4. 이 기기의 알림 켜기 — 구독 저장(같은 endpoint면 갱신·지금 회원으로) ──
-- 한 회원의 기기는 최근 10개까지 — 넘으면 오래된 것부터 지운다(지운 기기는 다시 켜면 된다)
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
begin
    if p_endpoint is null or char_length(p_endpoint) not between 12 and 1000 or p_endpoint !~ '^https://'
       or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{40,200}=*$'
       or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{8,100}=*$' then
        raise exception 'invalid_push_subscription';
    end if;
    perform public.throttle_hit('push_subscribe', 20, interval '1 hour');

    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values (v_uid, p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update
        set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = clock_timestamp();

    delete from public.push_subscriptions
    where user_id = v_uid
      and id not in (select id from public.push_subscriptions where user_id = v_uid order by updated_at desc limit 10);
end;
$$;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- ─── 5. 이 기기의 알림 끄기 · 로그아웃 — 내 것만 지운다 ──────────────────────
create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    delete from public.push_subscriptions where endpoint = p_endpoint and user_id = v_uid;
end;
$$;
revoke execute on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- ─── 6. 내 기기 구독 일괄 정리 — 다른 기기 로그아웃(비밀번호 변경 = 이 기기는 남긴다 · 재설정 = 전부) ──
create or replace function public.clear_my_push_subscriptions(p_keep_endpoint text default null)
returns integer
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_count integer;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    delete from public.push_subscriptions
    where user_id = v_uid and endpoint is distinct from p_keep_endpoint;
    get diagnostics v_count = row_count;
    return v_count;
end;
$$;
revoke execute on function public.clear_my_push_subscriptions(text) from public, anon;
grant execute on function public.clear_my_push_subscriptions(text) to authenticated;

-- ─── 7. 발송할 일감(service_role 전용 — 발송 라우트만 부른다) ───────────────
-- 받은 알림 id 가운데 **아직 안 읽었고 · 푸시 대상 타입이고 · 받는 회원이 활성이고 · 구독이 있는** 것만, 구독 목록과 함께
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
      and public.is_push_type(n.type)
      and public.is_active_member(n.user_id)
      and s.subs is not null
    order by n.created_at;
$$;
revoke all on function public.get_push_jobs(uuid[]) from public, anon, authenticated;
grant execute on function public.get_push_jobs(uuid[]) to service_role;

-- ─── 8. 사라진 구독 지우기(service_role 전용 — 푸시 서버가 404·410으로 답한 endpoint) ──
create or replace function public.prune_push_subscriptions(p_endpoints text[])
returns integer
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_count integer;
begin
    delete from public.push_subscriptions where endpoint = any (coalesce(p_endpoints, '{}'::text[]));
    get diagnostics v_count = row_count;
    return v_count;
end;
$$;
revoke all on function public.prune_push_subscriptions(text[]) from public, anon, authenticated;
grant execute on function public.prune_push_subscriptions(text[]) to service_role;

-- ─── 9. 알림 → 발송 라우트(문장 단위 트리거) ─────────────────────────────────
-- send_notifications는 받는 사람 여럿을 INSERT 한 번에 넣는다 — 그래서 문장마다 한 번, 그 문장의 id를 모아 한 번만 부른다.
-- pg_net 요청은 큐 테이블에 들어가 **커밋된 뒤에** 나간다(트랜잭션이 되돌아가면 요청도 없다).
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
        where public.is_push_type(n.type)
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

create trigger notifications_push_dispatch
    after insert on public.notifications
    referencing new table as new_rows
    for each statement execute function public.queue_push_dispatch();

-- ─── 10. 탈퇴 — 0128 본문에 푸시 구독 정리 한 줄을 더한다 ─────────────────────
create or replace function public.delete_my_account()
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    r record;
    v_paid_name text;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;

    -- 내 행을 잠근다 — 두 번 눌러도 한 번만. 이미 탈퇴했으면 조용히 끝낸다
    perform 1 from public.users where id = v_uid and deleted_at is null for update;
    if not found then return; end if;

    -- ① 내가 연 미확정 매칭. **잠근 뒤에** 스코어 유무를 본다(보드 저장도 매칭 행을 잠근다 — 먼저 보면 엇갈린다)
    for r in
        select id from public.matches
        where host_id = v_uid and confirmed_at is null
        order by id
        for update
    loop
        if exists (select 1 from public.games where match_id = r.id and jsonb_array_length(sets) > 0) then
            -- 스코어가 있다 — 입구만 닫는다. 확정은 자동 확정(0118)이 한다
            perform public.set_match_closed(r.id, true);
        else
            perform public.delete_match(r.id);
        end if;
    end loop;

    -- ② 참가만 한 미확정 · 시작 전 매칭에서 나간다(시작한 매칭의 명단은 기록이라 남긴다)
    for r in
        select m.id
        from public.match_members mm
        join public.matches m on m.id = mm.match_id
        where mm.user_id = v_uid and m.host_id <> v_uid
          and m.confirmed_at is null and public.match_start_at(m) > now()
    loop
        -- 정산 완료된 사람은 나갈 수 없다(0122) — 탈퇴는 막지 않는다: 내 표시를 먼저 지우고(댓글 한 줄) 나간다
        delete from public.match_payments where match_id = r.id and user_id = v_uid returning name into v_paid_name;
        if found then
            perform public.insert_system_comment(r.id, 'payment_unpaid', v_uid, jsonb_build_object('name', v_paid_name));
        end if;
        perform public.leave_match(r.id);
    end loop;
    delete from public.match_applications where user_id = v_uid;

    -- 정산 계좌(0120) — users 행은 익명화되어 남으므로 cascade가 돌지 않는다. 직접 지운다
    delete from public.user_payout_accounts where user_id = v_uid;

    -- 커뮤니티·쪽지(0125~0128) — 글·댓글·쪽지는 남긴다(작성자 「탈퇴한 회원」). 내 흔적만 지운다:
    -- 차단(양방향) · 비밀글 열람 · 읽음 위치. 내가 낸 신고는 처리 기록이라 남긴다
    delete from public.user_blocks where blocker_id = v_uid or blocked_id = v_uid;
    delete from public.post_unlocks where user_id = v_uid;
    delete from public.conversation_reads where user_id = v_uid;

    -- 웹 푸시(0129) — 알림을 켠 기기의 수신 주소(개인정보처리방침 5조: 탈퇴하면 지운다)
    delete from public.push_subscriptions where user_id = v_uid;

    -- ③ 익명화 — 위 알림이 실명으로 나간 뒤에. `ntrp`는 남긴다(온보딩 게이트의 술어가 `ntrp is null`이다, 0084)
    update public.users set
        name = '탈퇴한 회원', nickname = '탈퇴한 회원',
        email = 'deleted+' || v_uid::text || '@deleted.local',
        login_id = null, phone = null, profile_image = null, gender = null, dominant_hand = null,
        tennis_start_date = null, racket_brand = null, racket_model = null,
        personal_ntrp = null, stats_hidden = true, message_policy = 'none', deleted_at = now()
    where id = v_uid;

    -- ④ 로그인 계정 삭제 — identity·세션이 함께 지워진다(cascade). public.users.id는 auth.users를 참조하지 않아(0010)
    --    익명화된 행과 경기 기록은 남는다. 같은 이메일·같은 소셜 계정은 새 계정으로 다시 가입할 수 있다
    delete from auth.users where id = v_uid;
end;
$$;

