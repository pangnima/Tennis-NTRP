-- 20261224133641 0153_club_posts
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-24
-- 0153 클럽 글 (P8 3단계 — 오너 결정 12-24)
--
-- 왜: 클럽 안의 글과 공지. 글은 제자리(`posts`)에 살고 클럽 꼬리표만 단다 — 댓글 · 답글 · 사진 · 신고 · 요청 키 · 알림이 그대로 쓰인다.
-- 결정: ① 칸 하나 `posts.club_id`. 클럽 글의 말머리는 둘(일반 `free` · 공지 `notice`)이고 비밀글 · 매칭 붙이기는 없다(CHECK)
--       ② **클럽 글은 클럽 회원만 읽는다** — 목록(`posts_select`)과 본문 · 댓글 · 사진의 문(`can_read_post`) 두 식의 **맨 바깥 `and`**에 건다.
--          글쓴이 예외 안에 넣지 않는다: 클럽을 나간 글쓴이에게도 없는 글이다(글은 남고 본인은 못 읽고 못 고친다)
--       ③ 쓰는 문은 새 함수 `create_club_post`(+ 요청 키 `_once`)다 — `create_post`의 서명을 바꾸지 않는다(더하기만 하는 변경).
--          **공지는 클럽장 · 운영진만** 쓰고, 쓰면 글쓴이를 뺀 클럽 회원에게 `club_notice`를 배열로 한 번 보낸다
--       ④ 클럽장 · 운영진은 그 클럽의 글 · 댓글을 지운다(`delete_post` · `delete_post_comment`). 숨기기(신고 처리)는 그대로 관리자의 일이다
--       ⑤ 댓글 · 답글의 알림은 받는 사람이 **아직 클럽 회원일 때만** 보낸다(읽을 수 없는 글의 알림을 만들지 않는다)
--       ⑥ 차단은 그대로다 — 클럽 안에서도 서로의 글 · 댓글이 안 보이고, 공지는 차단과 상관없이 보인다
--       ⑦ 커뮤니티 게시판(목록 · 공지 · 홈의 최근 글)은 앱이 `club_id is null`로 거른다 — 클럽 회원에게는 RLS가 클럽 글도 주기 때문이다
--
-- 기존 함수 아홉(`can_read_post` · `unlock_post` · `report_content` · `update_post` · `delete_post` · `delete_post_comment` ·
-- `set_post_images` · `add_post_comment` · `add_post_reply`)은 지금 정의를 그대로 옮기고 `(0153)` 줄만 더했다.
-- 더하기만 하는 변경이다(prod DB 먼저) — 옛 앱은 새 칸을 읽지 않고, 클럽 글은 스위치가 켜진 앱만 쓴다.

-- ─── 1. 꼬리표 ───────────────────────────────────────────────────────────────
alter table public.posts
    add column club_id uuid references public.clubs(id);
alter table public.posts
    add constraint posts_club_plain_check
    check (club_id is null or (category in ('free', 'notice') and not is_secret and match_id is null));
create index posts_club_idx on public.posts (club_id, created_at desc) where club_id is not null;
comment on column public.posts.club_id is '클럽 글의 꼬리표(0153). null = 커뮤니티 게시판의 글. 클럽 글은 그 클럽 회원만 읽는다 — 말머리는 free(일반) · notice(공지)뿐.';

-- ─── 2. 가시성 — 목록의 정책 + 본문 · 댓글 · 사진의 문 ─────────────────────────
-- 0126의 식에 클럽 조건을 **맨 바깥 `and`**로 더한다. `my_club_ids()`는 `(select …)`라 문장마다 한 번만 돈다(InitPlan)
alter policy posts_select on public.posts
    using ((hidden_at is null or author_id = (select auth.uid()))
           and (category = 'notice' or author_id is null
                or author_id <> all ((select public.block_peer_ids())::uuid[]))
           and (club_id is null or club_id = any ((select public.my_club_ids())::uuid[])));

-- 본문 · 댓글 · 사진의 문(0126의 정의 + 한 줄)
create or replace function public.can_read_post(p_post_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
    select exists (
        select 1 from public.posts p
        where p.id = p_post_id
          and (p.hidden_at is null or p.author_id = (select auth.uid()))
          and (p.category = 'notice' or p.author_id is null or p.author_id <> all (public.block_peer_ids()))
          and (p.club_id is null or p.club_id = any (public.my_club_ids()))   -- (0153) 클럽 글은 클럽 회원만 — 글쓴이도 나가면 못 읽는다
          and (not p.is_secret
               or p.author_id = (select auth.uid())
               or exists (select 1 from public.post_unlocks u
                          where u.post_id = p.id and u.user_id = (select auth.uid())))
    );
$$;

-- 비밀글 열기(0126의 정의 + 한 줄) — 클럽 글은 비밀글이 없지만, 클럽 밖 회원에게 글이 있다는 것을 알리지 않는다
create or replace function public.unlock_post(p_post_id uuid, p_password text)
returns jsonb
language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_post public.posts;
    v_hash text;
begin
    select * into v_post from public.posts p
    where p.id = p_post_id
      and (p.hidden_at is null or p.author_id = v_uid)
      and (p.author_id is null or p.author_id <> all (public.block_peer_ids()))
      and (p.club_id is null or p.club_id = any (public.my_club_ids()));   -- (0153) 클럽 밖 회원에게는 없는 글이다
    if not found then raise exception 'post_not_found'; end if;
    if not v_post.is_secret or v_post.author_id = v_uid
       or exists (select 1 from public.post_unlocks where post_id = p_post_id and user_id = v_uid) then
        return jsonb_build_object('status', 'unlocked');
    end if;

    perform public.throttle_hit('post_unlock', 10, interval '10 minutes');
    select password_hash into v_hash from public.post_secrets where post_id = p_post_id;
    if v_hash is null or p_password is null or crypt(p_password, v_hash) <> v_hash then
        return jsonb_build_object('status', 'wrong_password');
    end if;
    insert into public.post_unlocks (post_id, user_id) values (p_post_id, v_uid) on conflict do nothing;
    return jsonb_build_object('status', 'unlocked');
end;
$$;

-- 신고(0128의 정의 + 한 줄) — 댓글 갈래는 `can_read_post`가 이미 가린다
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

-- ─── 3. 클럽 글쓰기 — 새 함수 ───────────────────────────────────────────────
-- 클럽 회원 누구나 일반 글을, **클럽장 · 운영진만 공지**를 쓴다. 제목 · 본문 검사는 `assert_post_input`에 맡긴다
-- (`free`로 넘겨 「공지는 관리자만」을 건너뛴다 — 클럽 공지의 자격은 `lock_club_role`의 역할로 본다).
-- 공지 알림은 배열로 **한 번** 보낸다(푸시 트리거가 문장마다 한 번 돈다). 한 사람이 하루 5번까지 — 알림이 200명에게 간다
create or replace function public.create_club_post(p_club_id uuid, p_category text, p_title text, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_role text := public.lock_club_role(p_club_id, 'member');   -- 클럽 회원이 아니면 `club_not_found`
    v_uid uuid := auth.uid();
    v_id uuid;
begin
    if p_category is null or p_category not in ('free', 'notice') then raise exception 'invalid_post_category'; end if;
    if p_category = 'notice' and v_role = 'member' then raise exception 'club_forbidden'; end if;
    perform public.assert_post_input(v_uid, 'free', p_title, p_body, null, null);
    perform public.throttle_hit('post_create', 5, interval '10 minutes');
    if p_category = 'notice' then perform public.throttle_hit('club_notice', 5, interval '1 day'); end if;

    insert into public.posts (author_id, category, title, club_id)
    values (v_uid, p_category, btrim(p_title), p_club_id)
    returning id into v_id;
    insert into public.post_bodies (post_id, body) values (v_id, btrim(p_body));

    if p_category = 'notice' then
        perform public.send_notifications(
            array(select cm.user_id from public.club_members cm where cm.club_id = p_club_id and cm.user_id <> v_uid),
            'club_notice', null, null, v_uid,
            public.club_payload(p_club_id) || jsonb_build_object('postId', v_id, 'postTitle', btrim(p_title)),
            'club_notice:' || v_id);
    end if;
    return v_id;
end;
$$;
revoke execute on function public.create_club_post(uuid, text, text, text) from public, anon;
grant execute on function public.create_club_post(uuid, text, text, text) to authenticated;

-- 요청 키가 붙는 겉(0148과 같은 모양) — 응답만 끊긴 글쓰기를 다시 눌러도 한 번만 저장한다
create or replace function public.create_club_post_once(p_request_key text, p_club_id uuid, p_category text, p_title text, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_prev jsonb := public.claim_request_key(p_request_key);
    v_id uuid;
begin
    if v_prev is not null then return (v_prev->>'id')::uuid; end if;
    v_id := public.create_club_post(p_club_id, p_category, p_title, p_body);
    perform public.keep_request_result(p_request_key, v_id);
    return v_id;
end;
$$;
revoke execute on function public.create_club_post_once(text, uuid, text, text, text) from public, anon;
grant execute on function public.create_club_post_once(text, uuid, text, text, text) to authenticated;

-- ─── 4. 고치기 — 클럽 글은 클럽 회원인 글쓴이만 · 말머리 둘(0126의 정의 + 두 곳) ──────
create or replace function public.update_post(
    p_post_id uuid, p_category text, p_title text, p_body text,
    p_match_id uuid default null, p_secret boolean default false, p_password text default null
)
returns void
language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_post public.posts;
    v_secret boolean := coalesce(p_secret, false);
begin
    select * into v_post from public.posts where id = p_post_id for update;
    if not found then raise exception 'post_not_found'; end if;
    -- (0153) 클럽 글 — 클럽을 나간 글쓴이에게는 없는 글이다(읽지 못하는 글을 고치지 못한다)
    if v_post.club_id is not null and not (v_post.club_id = any (public.my_club_ids())) then raise exception 'post_not_found'; end if;
    if v_post.author_id is distinct from v_uid then raise exception 'not_post_owner'; end if;
    if v_post.hidden_at is not null then raise exception 'post_hidden'; end if;
    if v_post.club_id is not null then
        -- (0153) 클럽 글의 말머리는 둘(일반 `free` · 공지 `notice`), 공지는 클럽장 · 운영진만. 비밀글 · 매칭 붙이기는 없다.
        -- 제목 · 본문 검사는 같은 함수에 맡긴다(`free`로 넘겨 「공지는 관리자만」을 건너뛴다 — 클럽 공지의 자격은 위에서 봤다)
        if p_category is null or p_category not in ('free', 'notice') then raise exception 'invalid_post_category'; end if;
        if p_category = 'notice' and not public.is_club_officer(v_post.club_id) then raise exception 'club_forbidden'; end if;
        if p_match_id is not null then raise exception 'post_match_not_allowed'; end if;
        if v_secret then raise exception 'post_secret_not_allowed'; end if;
        perform public.assert_post_input(v_uid, 'free', p_title, p_body, null, null);
    else
        perform public.assert_post_input(v_uid, p_category, p_title, p_body, p_match_id, v_post.match_id);
    end if;

    if v_secret then
        if p_category = 'notice' then raise exception 'post_secret_not_allowed'; end if;
        if p_password is not null then
            insert into public.post_secrets (post_id, password_hash)
            values (p_post_id, public.hash_match_password(p_password))
            on conflict (post_id) do update set password_hash = excluded.password_hash;
            delete from public.post_unlocks where post_id = p_post_id;
        elsif not v_post.is_secret then
            raise exception 'invalid_password';   -- 비밀글로 바꾸려면 비밀번호가 있어야 한다
        end if;
    else
        delete from public.post_secrets where post_id = p_post_id;
        delete from public.post_unlocks where post_id = p_post_id;
    end if;

    update public.posts
    set category = p_category, title = btrim(p_title), match_id = p_match_id, is_secret = v_secret, updated_at = now()
    where id = p_post_id;
    update public.post_bodies set body = btrim(p_body) where post_id = p_post_id;
end;
$$;

-- ─── 5. 지우기 — 클럽장 · 운영진도(0126 · 0141의 정의 + 한 곳씩) ───────────────
create or replace function public.delete_post(p_post_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_post public.posts;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_post from public.posts where id = p_post_id for update;
    if not found then return; end if;   -- 이미 지워졌으면 조용히 통과
    -- (0153) 클럽 글 — 클럽을 나간 글쓴이는 지우지 못한다(없는 글이다). 클럽장 · 운영진은 그 클럽의 글을 지운다
    if v_post.club_id is not null and not public.is_admin() then
        if not (v_post.club_id = any (public.my_club_ids())) then raise exception 'post_not_found'; end if;
        if v_post.author_id is distinct from v_uid and not public.is_club_officer(v_post.club_id) then raise exception 'not_post_owner'; end if;
    elsif v_post.author_id is distinct from v_uid and not public.is_admin() then raise exception 'not_post_owner'; end if;
    delete from public.notifications where dedupe_key in ('post_commented:' || p_post_id, 'club_notice:' || p_post_id);
    delete from public.posts where id = p_post_id;
end;
$$;

create or replace function public.delete_post_comment(p_comment_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_comment public.post_comments;
    v_gone integer;
    v_club uuid;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_comment from public.post_comments where id = p_comment_id for update;
    if not found then return; end if;   -- 이미 지워졌으면 조용히 통과
    -- (0153) 클럽 글의 댓글 — 클럽장 · 운영진도 지운다. 클럽을 나간 사람은 제 댓글도 지우지 못한다(읽지 못하는 글이다)
    select p.club_id into v_club from public.posts p where p.id = v_comment.post_id;
    if v_club is not null and not public.is_admin() then
        if not (v_club = any (public.my_club_ids()))
           or (v_comment.author_id is distinct from v_uid and not public.is_club_officer(v_club)) then
            raise exception 'not_post_comment_owner';
        end if;
    elsif v_comment.author_id is distinct from v_uid and not public.is_admin() then
        raise exception 'not_post_comment_owner';
    end if;
    -- 숨긴 댓글은 숨길 때 이미 수에서 뺐다(0128) — 이 댓글과 답글 모두 보이는 것만 센다
    select (case when v_comment.hidden_at is null then 1 else 0 end)
         + (select count(*) from public.post_comments r where r.parent_id = p_comment_id and r.hidden_at is null)
    into v_gone;
    delete from public.post_comments where id = p_comment_id;
    if v_gone > 0 then
        update public.posts set comment_count = greatest(comment_count - v_gone, 0) where id = v_comment.post_id;
    end if;
end;
$$;

-- ─── 6. 사진 — 클럽을 나간 글쓴이는 못 고친다(0142의 정의 + 한 줄) ──────────────
create or replace function public.set_post_images(p_post_id uuid, p_paths text[])
returns text[]
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_post public.posts;
    v_paths text[] := coalesce(p_paths, '{}');
    v_old text[];
    v_path text;
begin
    select * into v_post from public.posts where id = p_post_id for update;
    if not found then raise exception 'post_not_found'; end if;
    -- (0153) 클럽 글 — 클럽을 나간 글쓴이에게는 없는 글이다
    if v_post.club_id is not null and not (v_post.club_id = any (public.my_club_ids())) then raise exception 'post_not_found'; end if;
    if v_post.author_id is distinct from v_uid then raise exception 'not_post_owner'; end if;
    if v_post.hidden_at is not null then raise exception 'post_hidden'; end if;
    if cardinality(v_paths) > 3 then raise exception 'too_many_images'; end if;
    if (select count(distinct p) from unnest(v_paths) p) <> cardinality(v_paths) then raise exception 'invalid_image_path'; end if;

    foreach v_path in array v_paths loop
        -- 내 폴더의 「<uuid>.webp|jpg」만 — 남의 파일 · 다른 버킷의 경로를 글에 붙일 수 없다
        if v_path !~ ('^' || v_uid::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$') then
            raise exception 'invalid_image_path';
        end if;
        if not exists (select 1 from storage.objects o where o.bucket_id = 'community-images' and o.name = v_path) then
            raise exception 'image_not_found';
        end if;
        if exists (select 1 from public.post_bodies b where b.post_id <> p_post_id and b.image_paths @> array[v_path]) then
            raise exception 'image_in_use';
        end if;
    end loop;

    select b.image_paths into v_old from public.post_bodies b where b.post_id = p_post_id;
    update public.post_bodies set image_paths = v_paths where post_id = p_post_id;
    update public.posts set image_count = cardinality(v_paths) where id = p_post_id;
    return array(select o from unnest(coalesce(v_old, '{}')) o where o <> all (v_paths));
end;
$$;

-- ─── 7. 댓글 · 답글 — 알림은 받는 사람이 아직 클럽 회원일 때만(0126 · 0141의 정의 + 한두 곳) ──
create or replace function public.add_post_comment(p_post_id uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_post public.posts;
    v_body text := btrim(coalesce(p_body, ''));
    v_key text := 'post_commented:' || p_post_id;
    v_id uuid;
begin
    if not public.can_read_post(p_post_id) then raise exception 'post_not_found'; end if;
    select * into v_post from public.posts where id = p_post_id for update;
    if not found then raise exception 'post_not_found'; end if;
    if v_post.hidden_at is not null then raise exception 'post_hidden'; end if;
    if char_length(v_body) not between 1 and 500 then raise exception 'invalid_comment'; end if;
    perform public.throttle_hit('post_comment', 30, interval '10 minutes');

    insert into public.post_comments (post_id, author_id, body) values (p_post_id, v_uid, v_body) returning id into v_id;
    update public.posts set comment_count = comment_count + 1 where id = p_post_id;

    -- 글쓴이에게, 글마다 안 읽은 알림 1건. 게시판은 함께 친 적 없는 사람들의 자리라 actorName은 실명 대신 닉네임으로 덮는다
    if v_post.author_id is not null and v_post.author_id <> v_uid
       -- (0153) 클럽 글 — 글쓴이가 클럽을 나갔으면 알리지 않는다(읽을 수 없는 글의 알림을 보내지 않는다)
       and (v_post.club_id is null or exists (select 1 from public.club_members cm where cm.club_id = v_post.club_id and cm.user_id = v_post.author_id)) then
        delete from public.notifications
        where dedupe_key = v_key and user_id = v_post.author_id and read_at is not null;
        perform public.send_notifications(
            array[v_post.author_id], 'post_commented', null, null, v_uid,
            jsonb_strip_nulls(jsonb_build_object(
                'postId', p_post_id, 'postTitle', v_post.title,
                'actorName', (select coalesce(nullif(btrim(u.nickname), ''), u.name) from public.users u where u.id = v_uid))),
            v_key);
    end if;
    return v_id;
end;
$$;

create or replace function public.add_post_reply(p_parent_id uuid, p_body text)
returns uuid
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_parent public.post_comments;
    v_post public.posts;
    v_body text := btrim(coalesce(p_body, ''));
    v_key text;
    v_id uuid;
    v_actor text;
    v_parent_author uuid;
begin
    select * into v_parent from public.post_comments where id = p_parent_id;
    if not found or v_parent.hidden_at is not null
        or (v_parent.author_id is not null and v_parent.author_id = any (public.block_peer_ids())) then
        raise exception 'comment_not_found';
    end if;
    if v_parent.parent_id is not null then raise exception 'reply_depth_exceeded'; end if;
    if not public.can_read_post(v_parent.post_id) then raise exception 'post_not_found'; end if;
    select * into v_post from public.posts where id = v_parent.post_id for update;
    if not found then raise exception 'post_not_found'; end if;
    if v_post.hidden_at is not null then raise exception 'post_hidden'; end if;
    if char_length(v_body) not between 1 and 500 then raise exception 'invalid_comment'; end if;
    perform public.throttle_hit('post_comment', 30, interval '10 minutes');

    insert into public.post_comments (post_id, author_id, body, parent_id)
    values (v_post.id, v_uid, v_body, p_parent_id) returning id into v_id;
    update public.posts set comment_count = comment_count + 1 where id = v_post.id;

    v_key := 'post_commented:' || v_post.id;
    v_actor := (select coalesce(nullif(btrim(u.nickname), ''), u.name) from public.users u where u.id = v_uid);
    -- 원댓글 쓴 사람 — 나 자신이 아니고, 그 사람이 글쓴이와 차단 관계가 아닐 때만(읽을 수 없는 글의 알림을 보내지 않는다)
    v_parent_author := v_parent.author_id;
    if v_parent_author is not null and (v_parent_author = v_uid or exists (
        select 1 from public.user_blocks b
        where v_post.author_id is not null
          and ((b.blocker_id = v_parent_author and b.blocked_id = v_post.author_id)
            or (b.blocker_id = v_post.author_id and b.blocked_id = v_parent_author)))) then
        v_parent_author := null;
    end if;
    -- (0153) 클럽 글 — 클럽을 나간 사람에게는 알리지 않는다
    if v_parent_author is not null and not (v_post.club_id is null or exists (select 1 from public.club_members cm where cm.club_id = v_post.club_id and cm.user_id = v_parent_author)) then
        v_parent_author := null;
    end if;

    if v_parent_author is not null then
        delete from public.notifications where dedupe_key = v_key and user_id = v_parent_author and read_at is not null;
        perform public.send_notifications(
            array[v_parent_author], 'post_commented', null, null, v_uid,
            jsonb_strip_nulls(jsonb_build_object(
                'postId', v_post.id, 'postTitle', v_post.title, 'actorName', v_actor, 'reply', true, 'commentId', v_id)),
            v_key);
    end if;
    -- 글쓴이 — 원댓글 쓴 사람과 같으면 위의 한 건으로 끝난다
    if v_post.author_id is not null and v_post.author_id <> v_uid and v_post.author_id is distinct from v_parent_author
       and (v_post.club_id is null or exists (select 1 from public.club_members cm where cm.club_id = v_post.club_id and cm.user_id = v_post.author_id)) then   -- (0153)
        delete from public.notifications where dedupe_key = v_key and user_id = v_post.author_id and read_at is not null;
        perform public.send_notifications(
            array[v_post.author_id], 'post_commented', null, null, v_uid,
            jsonb_strip_nulls(jsonb_build_object('postId', v_post.id, 'postTitle', v_post.title, 'actorName', v_actor)),
            v_key);
    end if;
    return v_id;
end;
$$;

