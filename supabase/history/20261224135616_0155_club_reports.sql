-- 20261224135616 0155_club_reports
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0155 클럽 신고 (P8 4단계 오픈 준비 — 오너 결정 12-24)
--
-- 왜: 클럽의 이름 · 소개는 클럽 밖 회원에게도 보인다(찾기 · 클럽 화면 · 초대 카드). 문제가 있으면 알릴 길과 가릴 손이 있어야 연다.
-- 결정: ① 신고 대상에 `club`을 더한다(0154) — 스냅샷은 이름(제목) · 소개(본문) · 지역 · 회원 수, 쓴 사람은 **클럽장**(이름 · 소개를 고치는 사람)
--       ② 관리자의 손은 그대로 셋(숨기기 · 문제없음 · 되돌리기) — 숨기기 = `clubs.hidden_at`(0151에 칸과 읽기 규칙이 이미 있다):
--          숨긴 클럽은 찾기 · 가입 신청 · 초대 링크에서 빠지고, 클럽 회원에게는 「숨김」 칩과 함께 그대로 보인다(매칭 · 글도 그대로)
--       ③ 신고할 수 있는 것은 내게 보이는 클럽 — 공개 클럽이거나 내 클럽. 클럽장은 제 클럽을 신고할 수 없다(`cannot_report_self`)
--       ④ 클럽 글 · 댓글의 스냅샷에 클럽 이름을 싣는다 — 관리자는 클럽 글을 직접 읽지 못한다(RLS에 관리자 갈래 없음 · 0153)
-- 새 함수는 없다 — 셋 모두 로컬의 마지막 정의에 줄만 더했다(`report_target` 0142 · `set_content_hidden` 0128 · `report_content` 0153).
-- `resolve_report` · `admin_hide_content` · `admin_report_list`는 종류를 가리지 않아 그대로다.
-- 더하기만 하는 변경(prod DB 먼저). **0154가 먼저다**.

-- ─── 1. 신고 대상을 읽는다(내부) ─────────────────────────────────────────────
create or replace function public.report_target(p_kind text, p_target_id uuid)
returns table(author_id uuid, snapshot jsonb)
language sql stable security definer
set search_path = public
as $$
    select p.author_id, jsonb_strip_nulls(jsonb_build_object(
        'title', p.title, 'body', b.body, 'category', p.category, 'postId', p.id,
        'imageCount', nullif(p.image_count, 0),
        'clubId', p.club_id, 'clubName', cl.name,   -- (0155) 클럽 글이면 어느 클럽의 글인지 — 관리자는 클럽 글을 직접 읽지 못한다
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.posts p
    left join public.post_bodies b on b.post_id = p.id
    left join public.clubs cl on cl.id = p.club_id
    left join public.users u on u.id = p.author_id
    where p_kind = 'post' and p.id = p_target_id
    union all
    select c.author_id, jsonb_strip_nulls(jsonb_build_object(
        'body', c.body, 'postId', c.post_id, 'title', p.title,
        'clubId', p.club_id, 'clubName', cl.name,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.post_comments c
    join public.posts p on p.id = c.post_id
    left join public.clubs cl on cl.id = p.club_id
    left join public.users u on u.id = c.author_id
    where p_kind = 'post_comment' and c.id = p_target_id
    union all
    select m.sender_id, jsonb_strip_nulls(jsonb_build_object(
        'body', m.body, 'authorName', u.name, 'authorNickname', u.nickname))
    from public.messages m
    left join public.users u on u.id = m.sender_id
    where p_kind = 'message' and m.id = p_target_id
    union all
    -- (0155) 클럽 — 이름 · 소개를 적는 사람은 클럽장이다(`update_club`). 스냅샷의 제목 = 이름, 본문 = 소개
    select o.user_id, jsonb_strip_nulls(jsonb_build_object(
        'title', c.name, 'body', nullif(btrim(coalesce(c.intro, '')), ''), 'clubId', c.id,
        'region', c.region, 'memberCount', c.member_count,
        'authorName', u.name, 'authorNickname', u.nickname))
    from public.clubs c
    left join public.club_members o on o.club_id = c.id and o.role = 'owner'
    left join public.users u on u.id = o.user_id
    where p_kind = 'club' and c.id = p_target_id and c.closed_at is null;
$$;
revoke execute on function public.report_target(text, uuid) from public, anon, authenticated;

-- ─── 2. 숨기기 · 되돌리기(내부) ──────────────────────────────────────────────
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
    elsif p_kind = 'club' then
        -- (0155) 숨긴 클럽은 찾기 · 가입 신청 · 초대 링크에서 빠진다. 클럽 회원에게는 그대로 보인다(`clubs_select` · 0151)
        update public.clubs set hidden_at = case when p_hidden then now() end
        where id = p_target_id and (hidden_at is null) = p_hidden;
    end if;
end;
$$;
revoke execute on function public.set_content_hidden(text, uuid, boolean) from public, anon, authenticated;

-- ─── 3. 신고하기 ─────────────────────────────────────────────────────────────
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

    -- 내가 볼 수 있는 것만 — 글은 목록에 보이면(비밀글의 제목 포함), 댓글은 그 글을 읽을 수 있으면, 쪽지는 내 대화의 것, 클럽은 내게 보이면
    if p_kind = 'post' then
        select exists (
            select 1 from public.posts p
            where p.id = p_target_id and p.hidden_at is null
              and (p.category = 'notice' or p.author_id is null or p.author_id <> all (public.block_peer_ids()))
              and (p.club_id is null or p.club_id = any (public.my_club_ids()))   -- (0153) 클럽 글은 클럽 회원만 신고한다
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
    elsif p_kind = 'club' then
        -- (0155) 클럽(이름 · 소개) — 찾기에 보이는 공개 클럽이거나 내 클럽일 때. 숨긴 · 닫힌 클럽은 신고할 것이 없다
        select exists (
            select 1 from public.clubs c
            where c.id = p_target_id and c.closed_at is null and c.hidden_at is null
              and (c.is_listed or c.id = any (public.my_club_ids()))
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

