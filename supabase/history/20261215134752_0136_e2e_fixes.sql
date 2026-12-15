-- 20261215134752 0136_e2e_fixes
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-15
-- 0136 12-15 전체 E2E에서 나온 DB 결함 다섯(오너 「전면 수정」 12-15 밤).
--
-- 1) 보호 칸 넷 — 「가입 후 변경할 수 없다」(약관 4조)는 이름·성별·주력손·테니스 시작일을 화면(PostgREST)에서 막지 않았다.
--    로그인 회원이 자기 행을 API로 고치면 그대로 바뀌었다(성별은 혼복 판정에 쓰이고 남에게 보이는 값). 이제 트리거가 막는다:
--    이름·성별·주력손은 **온보딩 전(ntrp가 아직 없을 때)**에만 채운다 — 소셜 가입자의 프로필 완성 한 문장이 ntrp와 함께 쓴다.
--    시작일은 **비어 있을 때 1회**(내 정보 — 필수가 되기 전에 가입한 회원) 또는 온보딩 전. 탈퇴 익명화는 security definer라 지나간다.
-- 2) 쪽지 「하루 새 상대 10명」 — 시도 제한 하나(`rate_limited`)로 던져 앱이 「10분 뒤에 다시」라고 말했다. 하루 제한은 따로
--    `message_daily_limit`으로 던진다(10분 30통은 그대로 `rate_limited`).
-- 3) 코트 찾기 — 별칭을 정확히 적었는데 공식 명칭도 같은 순위로 걸리면 「다른 이름」(via)이 비었다. 적은 키와 같은 별칭을 먼저 고른다.
-- 4) 탈퇴 — 내가 받는 사람인 열린 정산을 닫는다. 계좌는 지워지는데 정산이 열린 채라 참가자의 [계좌 복사]가 실패했다.
-- 5) 정산 자동 댓글 payload에 `userId`(회원일 때) — 앱이 회원 이름만 골라 「닉네임(김*수)」로 바꾼다(12-15 이름 표기, 비회원은 그대로).
--
-- 배포 순서: DB 먼저(옛 앱은 `message_daily_limit`을 모르는 코드로 받아 일반 오류 문구를 보인다 — 그 밖에는 더하기·좁히기뿐).

-- ─── 1. 보호 칸 ─────────────────────────────────────────────────────────────
create or replace function public.guard_user_protected_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
    if new.deleted_at is not null then
        new.personal_ntrp := null;
        new.personal_step := null;
    end if;
    if current_user not in ('authenticated', 'anon') then return new; end if;
    if new.role is distinct from old.role then raise exception 'protected_column'; end if;
    -- 탈퇴는 한 방향이다 — 찍힌 시각을 지우거나 바꿀 수 없다
    if old.deleted_at is not null and new.deleted_at is distinct from old.deleted_at then
        raise exception 'protected_column';
    end if;
    -- 이메일은 로그인 계정(auth)의 거울이다 — 탈퇴 익명화로 바꾸는 것만 허용
    if new.email is distinct from old.email and new.deleted_at is null then
        raise exception 'protected_column';
    end if;
    if new.personal_ntrp is distinct from old.personal_ntrp
       and not (new.personal_ntrp is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    if new.personal_step is distinct from old.personal_step
       and not (new.personal_step is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    if new.ntrp is distinct from old.ntrp
       and (old.ntrp is not null or new.ntrp is null or new.ntrp < 1.0 or new.ntrp > 7.0) then
        raise exception 'protected_column';
    end if;
    if new.login_id is distinct from old.login_id and old.login_id is not null
       and not (new.login_id is null and new.deleted_at is not null) then
        raise exception 'protected_column';
    end if;
    -- 이름·성별·주력손 — 가입(온보딩) 때 1회(0136). 온보딩 전은 ntrp가 비어 있다(0084)
    if old.ntrp is not null and (
           new.name is distinct from old.name
        or new.gender is distinct from old.gender
        or new.dominant_hand is distinct from old.dominant_hand) then
        raise exception 'protected_column';
    end if;
    -- 테니스 시작일 — 비어 있을 때 1회 또는 온보딩 전(0136)
    if new.tennis_start_date is distinct from old.tennis_start_date
       and old.tennis_start_date is not null and old.ntrp is not null then
        raise exception 'protected_column';
    end if;
    return new;
end;
$$;

-- ─── 2. 쪽지 — 하루 새 상대 제한은 따로 ─────────────────────────────────────
create or replace function public.send_message(p_to uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_body text := btrim(coalesce(p_body, ''));
    v_low uuid;
    v_high uuid;
    v_conv uuid;
    v_key text;
    v_id uuid;
begin
    if p_to is null or p_to = v_uid then raise exception 'cannot_message_self'; end if;
    if char_length(v_body) not between 1 and 1000 then raise exception 'invalid_message'; end if;
    if (select u.message_policy from public.users u where u.id = v_uid) = 'none' then
        raise exception 'message_disabled_self';
    end if;
    -- 탈퇴 · 차단(양방향) · 받지 않음 — 사유를 가르지 않는다
    if not public.is_active_member(p_to)
       or p_to = any (public.block_peer_ids())
       or (select u.message_policy from public.users u where u.id = p_to) = 'none' then
        raise exception 'message_not_allowed';
    end if;

    v_low := least(v_uid, p_to);
    v_high := greatest(v_uid, p_to);
    select id into v_conv from public.conversations where user_low = v_low and user_high = v_high for update;

    if v_conv is null then
        -- 하루 새 상대 10명 — 「잠시 후」가 아니라 내일이다. 시도 제한의 공통 코드를 이 갈래만 바꿔 던진다(0136)
        begin
            perform public.throttle_hit('message_new_thread', 10, interval '1 day');
        exception when raise_exception then
            if sqlerrm = 'rate_limited' then raise exception 'message_daily_limit'; end if;
            raise;
        end;
        insert into public.conversations (user_low, user_high) values (v_low, v_high)
        on conflict (user_low, user_high) do nothing
        returning id into v_conv;
        if v_conv is null then
            select id into v_conv from public.conversations where user_low = v_low and user_high = v_high for update;
        end if;
    elsif not exists (select 1 from public.messages m where m.conversation_id = v_conv and m.sender_id = p_to)
          and (select count(*) from public.messages m where m.conversation_id = v_conv and m.sender_id = v_uid) >= 3 then
        -- 상대가 한 번도 답하지 않았다 — 세 통까지만
        raise exception 'message_awaiting_reply';
    end if;
    perform public.throttle_hit('message_send', 30, interval '10 minutes');

    insert into public.messages (conversation_id, sender_id, body) values (v_conv, v_uid, v_body) returning id into v_id;
    update public.conversations set last_message_at = now() where id = v_conv;
    insert into public.conversation_reads (conversation_id, user_id, last_read_at) values (v_conv, v_uid, clock_timestamp())
    on conflict (conversation_id, user_id) do update set last_read_at = excluded.last_read_at;

    -- 대화마다 안 읽은 알림 1건. 쪽지는 함께 친 적 없는 사람도 보내므로 actorName은 실명 대신 닉네임으로 덮는다
    v_key := 'message_received:' || v_conv;
    delete from public.notifications where dedupe_key = v_key and user_id = p_to and read_at is not null;
    perform public.send_notifications(
        array[p_to], 'message_received', null, null, v_uid,
        jsonb_strip_nulls(jsonb_build_object(
            'actorName', (select coalesce(nullif(btrim(u.nickname), ''), u.name) from public.users u where u.id = v_uid))),
        v_key);
    return v_id;
end;
$$;

-- ─── 3. 코트 찾기 — 정확히 적은 별칭을 「다른 이름」으로 ──────────────────────
create or replace function public.search_court_names(p_query text default '', p_limit integer default 8)
returns table (name text, uses bigint, official boolean, via text)
language plpgsql stable security definer
set search_path = public
as $$
declare
    q text := public.court_key(regexp_replace(coalesce(p_query, ''), '[%_\\]', '', 'g'));
    v_sub text;
    v_jamo boolean;
begin
    if auth.uid() is null then raise exception 'not_authenticated'; end if;
    v_sub := '%' || array_to_string(regexp_split_to_array(q, ''), '%') || '%';
    v_jamo := q ~ '^[ㄱ-ㅎ]+$';
    return query
    with spell as (
        select m.court_name as n, public.court_key(m.court_name) as k, count(*) as c, max(m.created_at) as last
        from public.matches m
        where m.court_name is not null
        group by m.court_name
    ), grp as (
        select distinct on (s.k) s.k, s.n, sum(s.c) over (partition by s.k) as total
        from spell s
        order by s.k, s.c desc, s.last desc
    ), keys as (
        select c.id, c.name as n, a.alias as al, a.key = public.court_key(c.name) as self,
               (q <> '' and a.key = q) as exact,
               case when q = '' or a.key like q || '%' then 0
                    when a.key like '%' || q || '%' then 1
                    when not v_jamo and a.key like v_sub then 2
                    when v_jamo and public.hangul_choseong(a.key) like '%' || q || '%' then 2
               end as r
        from public.courts c join public.court_aliases a on a.court_id = c.id
    ), off as (
        -- 「다른 이름」 — 적은 키와 똑같은 별칭이 있으면 그것(0136), 아니면 가장 잘 걸린 별칭(공식 명칭으로 걸리면 없음)
        select k.id, k.n, min(k.r) as r,
               (array_agg(case when k.self then null else k.al end order by k.exact desc, k.r, k.self desc, char_length(k.al)))[1] as best
        from keys k
        where k.r is not null
        group by k.id, k.n
    ), tot as (
        select a.court_id, sum(g.total) as total
        from public.court_aliases a join grp g on g.k = a.key
        group by a.court_id
    )
    select x.n, x.total, x.is_off, x.best
    from (
        select o.n, coalesce(t.total, 0)::bigint as total, true as is_off, o.best, o.r
        from off o left join tot t on t.court_id = o.id
        union all
        select g.n, g.total::bigint, false, null::text,
               case when q = '' or g.k like q || '%' then 0 when g.k like '%' || q || '%' then 1 else 2 end
        from grp g
        where not exists (select 1 from public.court_aliases a where a.key = g.k)
          and (q = ''
               or g.k like '%' || q || '%'
               or (not v_jamo and g.k like v_sub)
               or (v_jamo and public.hangul_choseong(g.k) like '%' || q || '%'))
    ) x
    order by x.is_off desc, x.r, x.total desc, x.n
    limit greatest(1, least(coalesce(p_limit, 8), 20));
end;
$$;

-- ─── 4·5. 정산 — 자동 댓글에 회원 id · 탈퇴하면 내가 받는 정산을 닫는다 ─────────
create or replace function public.set_match_payment(p_match_id uuid, p_user_id uuid, p_guest_name text, p_paid boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_settlement public.match_settlements;
    v_guest text := nullif(btrim(coalesce(p_guest_name, '')), '');
    v_name text;
    v_count integer;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_settlement from public.match_settlements where match_id = p_match_id for update;
    if not found then raise exception 'settlement_not_started'; end if;
    if v_settlement.payee_id <> v_uid then raise exception 'not_payee'; end if;
    if (p_user_id is null) = (v_guest is null) then raise exception 'payer_not_found'; end if;

    if not coalesce(p_paid, false) then
        delete from public.match_payments
        where match_id = p_match_id
          and ((p_user_id is not null and user_id = p_user_id) or (p_user_id is null and user_id is null and name = v_guest))
        returning name into v_name;
        if v_name is not null then
            -- userId = 회원일 때만(0136) — 앱이 회원 이름을 「닉네임(김*수)」로 바꾼다
            perform public.insert_system_comment(p_match_id, 'payment_unpaid', v_uid,
                                                 jsonb_strip_nulls(jsonb_build_object('name', v_name, 'userId', p_user_id)));
        end if;
        return;
    end if;

    -- 낼 사람은 지금 명단에 있는 사람(받는 사람 제외)
    if p_user_id is not null then
        if p_user_id = v_settlement.payee_id then raise exception 'payer_not_found'; end if;
        select u.name into v_name from public.match_members mm join public.users u on u.id = mm.user_id
        where mm.match_id = p_match_id and mm.user_id = p_user_id;
    else
        select g.name into v_name from public.match_guests g where g.match_id = p_match_id and g.name = v_guest;
    end if;
    if v_name is null then raise exception 'payer_not_found'; end if;

    insert into public.match_payments (match_id, user_id, name, amount)
    values (p_match_id, p_user_id, left(v_name, 20), v_settlement.amount)
    on conflict do nothing;
    get diagnostics v_count = row_count;
    if v_count = 0 then return; end if;   -- 이미 표시됨

    perform public.insert_system_comment(p_match_id, 'payment_paid', v_uid,
                                         jsonb_strip_nulls(jsonb_build_object('name', v_name, 'userId', p_user_id)));
    if p_user_id is not null then
        perform public.send_notifications(array[p_user_id], 'match_settlement', p_match_id, null, v_uid,
                                          jsonb_build_object('event', 'paid', 'amount', v_settlement.amount));
    end if;
end;
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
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
            perform public.insert_system_comment(r.id, 'payment_unpaid', v_uid,
                                                 jsonb_build_object('name', v_paid_name, 'userId', v_uid));
        end if;
        perform public.leave_match(r.id);
    end loop;
    delete from public.match_applications where user_id = v_uid;

    -- 내가 받는 사람인 열린 정산을 닫는다(0136) — 아래에서 계좌가 지워지면 참가자의 [계좌 복사]가 실패한다
    update public.match_settlements set closed_at = now() where payee_id = v_uid and closed_at is null;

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
