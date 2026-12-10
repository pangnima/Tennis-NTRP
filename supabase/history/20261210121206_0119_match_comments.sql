-- 20261210121206 0119_match_comments
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-10
-- 0119 매칭 댓글 — 매칭룸에서 참가자끼리 말하는 첫 창구(오너 결정 12-10).
--
-- 왜: 서비스 안에 회원끼리 연락할 수단이 없다(전화번호는 본인만 — 0110). 실시간 대화(ROADMAP P5)는 차단·신고·약관 재동의(P4)가
-- 먼저라 멀어, 그 전에 매칭 상세 아래에 가벼운 댓글을 둔다. 실시간이 아니다 — 화면을 그릴 때 읽는다.
-- 결정: ① 읽기·쓰기는 **참가 회원만**(공개 매칭이어도 — 연락처·사정이 오간다). 나가거나 내보내지면 읽지 못한다
--       ② 확정된 매칭에도 쓴다(확정은 게임을 잠그는 것이다 — 정산 이야기는 대개 경기 뒤에 오간다). 매칭 종료 30일 뒤 닫힌다
--       ③ 지우는 손은 작성자와 호스트(신고·차단이 생기기 전의 안전판 — P4). 고치기는 없다(지우고 다시 쓴다)
--       ④ `kind = 'system'`은 자동 댓글 — 정산 사건(0121)이 한 줄씩 남긴다. 문구는 앱이 event·payload로 만든다(알림과 같은 이유)
--       ⑤ 알림 `match_commented` — 매칭마다 **안 읽은 알림 1건**(읽은 뒤의 새 댓글은 다시 알린다)

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.match_comments (
    id         uuid primary key default gen_random_uuid(),
    match_id   uuid not null references public.matches(id) on delete cascade,
    author_id  uuid references public.users(id) on delete set null,
    kind       text not null default 'user' check (kind in ('user', 'system')),
    body       text,
    event      text,
    payload    jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
    created_at timestamptz not null default clock_timestamp(),
    constraint match_comments_shape_check check (
        (kind = 'user' and event is null and body is not null and char_length(body) between 1 and 500 and body = btrim(body))
        or (kind = 'system' and event is not null and body is null))
);
comment on table public.match_comments is '매칭 댓글(0119). 참가 회원만 읽고 쓴다 — 쓰기는 RPC 전용. kind=system은 자동 댓글(정산 사건).';
create index match_comments_match_idx on public.match_comments (match_id, created_at);
create index match_comments_author_idx on public.match_comments (author_id);

alter table public.match_comments enable row level security;
create policy match_comments_select on public.match_comments
    for select to authenticated using (public.is_match_member(match_id));
revoke all on public.match_comments from anon, authenticated;
grant select on public.match_comments to authenticated;

-- ─── 2. 알림 타입 추가 ───────────────────────────────────────────────────────
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented',
    'game_recorded', 'game_updated', 'game_deleted'));

-- ─── 3. 자동 댓글을 넣는 유일한 문(내부) ─────────────────────────────────────
create or replace function public.insert_system_comment(p_match_id uuid, p_event text, p_actor uuid, p_payload jsonb default '{}'::jsonb)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_id uuid;
begin
    insert into public.match_comments (match_id, author_id, kind, event, payload)
    values (p_match_id, p_actor, 'system', p_event,
            coalesce(p_payload, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
                'actorName', (select u.name from public.users u where u.id = p_actor))))
    returning id into v_id;
    return v_id;
end;
$$;
revoke all on function public.insert_system_comment(uuid, text, uuid, jsonb) from public, anon, authenticated;

-- ─── 4. 댓글 쓰기 ────────────────────────────────────────────────────────────
create or replace function public.add_match_comment(p_match_id uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_match public.matches;
    v_body text := btrim(coalesce(p_body, ''));
    v_key text := 'match_commented:' || p_match_id;
    v_others uuid[];
    v_id uuid;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_match from public.matches where id = p_match_id;
    if not found then raise exception 'match_not_found'; end if;
    if not exists (select 1 from public.match_members where match_id = p_match_id and user_id = v_uid) then
        raise exception 'not_match_member';
    end if;
    if char_length(v_body) not between 1 and 500 then raise exception 'invalid_comment'; end if;
    if public.match_end_at(v_match) + interval '30 days' < now() then raise exception 'comments_closed'; end if;
    perform public.throttle_hit('match_comment', 30, interval '10 minutes');

    insert into public.match_comments (match_id, author_id, body) values (p_match_id, v_uid, v_body) returning id into v_id;

    -- 매칭마다 안 읽은 알림 1건 — 이미 읽은 지난 알림은 치워야 같은 키로 다시 들어간다(유일 제약은 행이 있는 동안이다)
    select coalesce(array_agg(user_id), '{}'::uuid[]) into v_others
    from public.match_members where match_id = p_match_id and user_id <> v_uid;
    delete from public.notifications
    where dedupe_key = v_key and user_id = any(v_others) and read_at is not null;
    perform public.send_notifications(v_others, 'match_commented', p_match_id, null, v_uid, '{}'::jsonb, v_key);
    return v_id;
end;
$$;
revoke execute on function public.add_match_comment(uuid, text) from public, anon;
grant execute on function public.add_match_comment(uuid, text) to authenticated;

-- ─── 5. 댓글 지우기 — 작성자 ∨ 호스트. 자동 댓글은 기록이라 지우지 않는다 ────
create or replace function public.delete_match_comment(p_comment_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_comment public.match_comments;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_comment from public.match_comments where id = p_comment_id;
    if not found then return; end if;   -- 이미 지워졌으면 조용히 통과
    if v_comment.kind <> 'user' then raise exception 'comment_not_deletable'; end if;
    if v_comment.author_id is distinct from v_uid
       and not exists (select 1 from public.matches m where m.id = v_comment.match_id and m.host_id = v_uid) then
        raise exception 'not_comment_owner';
    end if;
    -- 작성자라도 매칭을 떠났으면 그 방의 글을 볼 수 없다 — 지우는 것도 참가 중일 때만
    if not exists (select 1 from public.match_members where match_id = v_comment.match_id and user_id = v_uid) then
        raise exception 'not_match_member';
    end if;
    delete from public.match_comments where id = p_comment_id;
end;
$$;
revoke execute on function public.delete_match_comment(uuid) from public, anon;
grant execute on function public.delete_match_comment(uuid) to authenticated;
