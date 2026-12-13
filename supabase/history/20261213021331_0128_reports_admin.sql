-- 20261213021331 0128_reports_admin
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-13
-- 0128 신고 · 관리자 숨김 · 탈퇴 정리 — 커뮤니티·쪽지의 안전판(오너 결정 12-12, P4에서 당겨 왔다).
--
-- 결정: ① 신고 대상은 글 · 댓글 · 쪽지 — 내가 볼 수 있는 것만 신고한다(비밀글도 제목은 보이므로 신고할 수 있다)
--       ② **스냅샷은 DB가 담는다** — 신고한 순간의 글자를 `reports.snapshot`에 넣는다. 관리자는 이 스냅샷으로 판단하고,
--          남의 쪽지함·비밀글을 직접 읽는 길은 없다(RLS에 관리자 갈래가 없다 — 0126)
--       ③ 관리자의 손은 셋: 숨기기(`hidden_at`) · 넘기기(문제없음) · 되돌리기. 숨긴 것은 쓴 사람에게만 보인다
--       ④ 관리자가 글 화면에서 바로 숨겨도 `reports` 행이 남는다 — 숨기면 관리자 눈에서도 사라지므로 되돌릴 손잡이가 필요하다
--       ⑤ 이용 제한(쓰기 정지)은 넣지 않는다 — 넣게 되면 `assert_can_write()`(0125) 한 곳
--       ⑥ 탈퇴: 글·댓글·쪽지는 남긴다(작성자 「탈퇴한 회원」 — 매칭 댓글과 같다). 차단·비밀글 열람·읽음 위치는 지운다

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.reports (
    id               uuid primary key default gen_random_uuid(),
    reporter_id      uuid references public.users(id) on delete set null,
    target_kind      text not null check (target_kind in ('post', 'post_comment', 'message')),
    target_id        uuid not null,
    target_author_id uuid references public.users(id) on delete set null,
    reason           text not null check (reason in ('spam', 'abuse', 'sexual', 'privacy', 'etc')),
    note             text check (note is null or char_length(note) between 1 and 300),
    snapshot         jsonb not null check (jsonb_typeof(snapshot) = 'object'),
    status           text not null default 'open' check (status in ('open', 'hidden', 'dismissed')),
    resolved_by      uuid references public.users(id) on delete set null,
    resolved_at      timestamptz,
    created_at       timestamptz not null default now(),
    constraint reports_once_key unique (reporter_id, target_kind, target_id)
);
comment on table public.reports is '신고(0128). 대상은 FK 없이 가리킨다(지워진 뒤에도 남는다) — 스냅샷이 증거. 정책 0개 — 읽기도 관리자 RPC.';
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_target_idx on public.reports (target_kind, target_id);

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;

-- ─── 2. 신고 대상을 읽는다(내부) — 쓴 사람 + 스냅샷. 없으면 0행 ───────────────
create or replace function public.report_target(p_kind text, p_target_id uuid)
returns table (author_id uuid, snapshot jsonb)
language sql stable security definer
set search_path = public
as $$
    select p.author_id, jsonb_strip_nulls(jsonb_build_object(
        'title', p.title, 'body', b.body, 'category', p.category, 'postId', p.id,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.posts p
    left join public.post_bodies b on b.post_id = p.id
    left join public.users u on u.id = p.author_id
    where p_kind = 'post' and p.id = p_target_id
    union all
    select c.author_id, jsonb_strip_nulls(jsonb_build_object(
        'body', c.body, 'postId', c.post_id, 'title', p.title,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.post_comments c
    join public.posts p on p.id = c.post_id
    left join public.users u on u.id = c.author_id
    where p_kind = 'post_comment' and c.id = p_target_id
    union all
    select m.sender_id, jsonb_strip_nulls(jsonb_build_object(
        'body', m.body, 'authorName', u.name, 'authorNickname', u.nickname))
    from public.messages m
    left join public.users u on u.id = m.sender_id
    where p_kind = 'message' and m.id = p_target_id;
$$;
revoke all on function public.report_target(text, uuid) from public, anon, authenticated;

-- ─── 3. 숨기기 · 되돌리기(내부) — 댓글 수도 함께 맞춘다 ──────────────────────
create or replace function public.set_content_hidden(p_kind text, p_target_id uuid, p_hidden boolean)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_post uuid;
begin
    if p_kind = 'post' then
        update public.posts set hidden_at = case when p_hidden then now() end
        where id = p_target_id and (hidden_at is null) = p_hidden;
    elsif p_kind = 'post_comment' then
        update public.post_comments set hidden_at = case when p_hidden then now() end
        where id = p_target_id and (hidden_at is null) = p_hidden
        returning post_id into v_post;
        if v_post is not null then
            update public.posts
            set comment_count = greatest(comment_count + case when p_hidden then -1 else 1 end, 0)
            where id = v_post;
        end if;
    elsif p_kind = 'message' then
        update public.messages set hidden_at = case when p_hidden then now() end
        where id = p_target_id and (hidden_at is null) = p_hidden;
    end if;
end;
$$;
revoke all on function public.set_content_hidden(text, uuid, boolean) from public, anon, authenticated;

-- ─── 4. 신고하기 ─────────────────────────────────────────────────────────────
create or replace function public.report_content(p_kind text, p_target_id uuid, p_reason text, p_note text default null)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_note text := nullif(btrim(coalesce(p_note, '')), '');
    v_author uuid;
    v_snapshot jsonb;
    v_visible boolean;
begin
    if p_reason is null or p_reason not in ('spam', 'abuse', 'sexual', 'privacy', 'etc') then
        raise exception 'invalid_report_reason';
    end if;
    if char_length(coalesce(v_note, '')) > 300 then raise exception 'invalid_report_note'; end if;

    -- 내가 볼 수 있는 것만 — 글은 목록에 보이면(비밀글의 제목 포함), 댓글은 그 글을 읽을 수 있으면, 쪽지는 내 대화의 것
    if p_kind = 'post' then
        select exists (
            select 1 from public.posts p
            where p.id = p_target_id and p.hidden_at is null
              and (p.category = 'notice' or p.author_id is null or p.author_id <> all (public.block_peer_ids()))
        ) into v_visible;
    elsif p_kind = 'post_comment' then
        select exists (
            select 1 from public.post_comments c
            where c.id = p_target_id and c.hidden_at is null and public.can_read_post(c.post_id)
              and (c.author_id is null or c.author_id <> all (public.block_peer_ids()))
        ) into v_visible;
    elsif p_kind = 'message' then
        select exists (
            select 1 from public.messages m
            where m.id = p_target_id and m.hidden_at is null and public.is_conversation_member(m.conversation_id)
        ) into v_visible;
    else
        raise exception 'report_target_not_found';
    end if;
    if not coalesce(v_visible, false) then raise exception 'report_target_not_found'; end if;

    select t.author_id, t.snapshot into v_author, v_snapshot from public.report_target(p_kind, p_target_id) t;
    if v_author = v_uid then raise exception 'cannot_report_self'; end if;
    perform public.throttle_hit('report', 10, interval '1 hour');

    insert into public.reports (reporter_id, target_kind, target_id, target_author_id, reason, note, snapshot)
    values (v_uid, p_kind, p_target_id, v_author, p_reason, v_note, coalesce(v_snapshot, '{}'::jsonb))
    on conflict (reporter_id, target_kind, target_id) do nothing;   -- 같은 것을 두 번 신고해도 한 건
end;
$$;
revoke execute on function public.report_content(text, uuid, text, text) from public, anon;
grant execute on function public.report_content(text, uuid, text, text) to authenticated;

-- ─── 5. 관리자: 신고 목록 ────────────────────────────────────────────────────
create or replace function public.admin_report_list(p_status text default 'open')
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
begin
    if not public.is_admin() then raise exception 'not_admin'; end if;
    return coalesce((
        select jsonb_agg(row_to_json(t) order by t."createdAt" desc)
        from (
            select r.id, r.target_kind as kind, r.target_id as "targetId", r.reason, r.note, r.snapshot, r.status,
                   r.created_at as "createdAt", r.resolved_at as "resolvedAt",
                   ru.name as "reporterName", r.target_author_id as "authorId"
            from public.reports r
            left join public.users ru on ru.id = r.reporter_id
            where r.status = coalesce(p_status, 'open')
            order by r.created_at desc
            limit 200
        ) t
    ), '[]'::jsonb);
end;
$$;
revoke execute on function public.admin_report_list(text) from public, anon;
grant execute on function public.admin_report_list(text) to authenticated;

-- ─── 6. 관리자: 신고 처리 — hide 숨기기 · dismiss 넘기기 · restore 되돌리기 ───
-- 같은 대상의 신고는 함께 닫힌다(여러 사람이 신고한 글을 한 번에 처리한다).
create or replace function public.resolve_report(p_report_id uuid, p_action text)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_report public.reports;
begin
    if not public.is_admin() then raise exception 'not_admin'; end if;
    if p_action is null or p_action not in ('hide', 'dismiss', 'restore') then raise exception 'invalid_report_action'; end if;
    select * into v_report from public.reports where id = p_report_id;
    if not found then raise exception 'report_not_found'; end if;

    if p_action = 'hide' then
        perform public.set_content_hidden(v_report.target_kind, v_report.target_id, true);
    elsif p_action = 'restore' then
        perform public.set_content_hidden(v_report.target_kind, v_report.target_id, false);
    end if;
    update public.reports
    set status = case when p_action = 'hide' then 'hidden' else 'dismissed' end,
        resolved_by = v_uid, resolved_at = now()
    where target_kind = v_report.target_kind and target_id = v_report.target_id
      and (status = 'open' or id = p_report_id or (p_action = 'restore' and status = 'hidden'));
end;
$$;
revoke execute on function public.resolve_report(uuid, text) from public, anon;
grant execute on function public.resolve_report(uuid, text) to authenticated;

-- ─── 7. 관리자: 글 화면에서 바로 숨기기 — 신고 행을 남긴다(되돌릴 손잡이) ────
create or replace function public.admin_hide_content(p_kind text, p_target_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_author uuid;
    v_snapshot jsonb;
begin
    if not public.is_admin() then raise exception 'not_admin'; end if;
    select t.author_id, t.snapshot into v_author, v_snapshot from public.report_target(p_kind, p_target_id) t;
    if not found then raise exception 'report_target_not_found'; end if;

    insert into public.reports (reporter_id, target_kind, target_id, target_author_id, reason, snapshot)
    values (v_uid, p_kind, p_target_id, v_author, 'etc', coalesce(v_snapshot, '{}'::jsonb))
    on conflict (reporter_id, target_kind, target_id) do nothing;
    perform public.set_content_hidden(p_kind, p_target_id, true);
    update public.reports set status = 'hidden', resolved_by = v_uid, resolved_at = now()
    where target_kind = p_kind and target_id = p_target_id and status in ('open', 'dismissed');
end;
$$;
revoke execute on function public.admin_hide_content(text, uuid) from public, anon;
grant execute on function public.admin_hide_content(text, uuid) to authenticated;

-- ─── 8. 탈퇴 — 0122 본문에 커뮤니티·쪽지의 정리를 더한다 ──────────────────────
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

