-- 20261213020655 0126_community
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-13
-- 0126 커뮤니티 — 말머리 있는 게시판 하나(오너 결정 12-12, ROADMAP P7을 먼저).
--
-- 왜: 회원끼리 말할 자리가 매칭룸 댓글뿐이라, 대타·인원을 구하거나 서비스에 바라는 것을 적을 곳이 없다.
-- 결정: ① 로그인 회원이면 누구나 쓰고 **회원만 읽는다**(anon에게 여는 문은 없다)
--       ② 말머리 다섯: free 자유 · sub 대타 구함 · recruit 인원 모집 · request 건의·요청 · notice 공지(관리자만)
--       ③ **비밀글** — 비밀번호를 건 글은 목록에 자물쇠와 제목만 보이고, 본문·댓글은 비밀번호를 맞힌 사람만 읽는다.
--          그래서 `posts`(목록에 보이는 것)와 `post_bodies`(본문)를 나눴다. 맞히면 `post_unlocks`에 남아 계속 열린다.
--          비밀번호 규칙·해시는 비공개 매칭과 같다(`hash_match_password`, 0099). 공지는 비밀글이 될 수 없다
--       ④ **매칭 연결** — 「대타 구함」·「인원 모집」 글에 내가 **호스트인 미확정 매칭**을 붙인다(초대가 호스트만의 일인 것과 같다)
--       ⑤ 본문·댓글의 가시성은 `can_read_post()` 하나 — 숨김 아님(∨ 글쓴이) ∧ 차단 아님 ∧ (비밀글 아님 ∨ 글쓴이 ∨ 연 사람)
--       ⑥ RLS에 관리자 갈래가 없다 — `is_admin()`은 회원에게 실행 권한이 없어(0103) 정책식에 넣으면 모든 조회가 깨진다.
--          관리자도 게시판에서는 보통 회원이고, 숨긴 글은 신고 화면의 스냅샷으로 본다(0128)
--       ⑦ 지우는 손: 글 = 글쓴이 ∨ 관리자, 댓글 = 작성자 ∨ 관리자(게시판은 글쓴이의 방이 아니다 — 매칭 댓글의 「호스트 삭제」를 옮기지 않는다)
--       ⑧ 알림 `post_commented` — 글쓴이에게, 글마다 **안 읽은 알림 1건**(0119와 같은 방식). 대상은 payload.postId로 가리킨다

-- ─── 1. 테이블 ───────────────────────────────────────────────────────────────
create table public.posts (
    id            uuid primary key default gen_random_uuid(),
    author_id     uuid references public.users(id) on delete set null,
    category      text not null check (category in ('free', 'sub', 'recruit', 'request', 'notice')),
    title         text not null check (char_length(title) between 1 and 60 and title = btrim(title)),
    match_id      uuid references public.matches(id) on delete set null,
    is_secret     boolean not null default false,
    comment_count integer not null default 0 check (comment_count >= 0),
    hidden_at     timestamptz,
    created_at    timestamptz not null default clock_timestamp(),
    updated_at    timestamptz,
    constraint posts_notice_plain_check check (category <> 'notice' or (not is_secret and match_id is null)),
    constraint posts_match_category_check check (match_id is null or category in ('sub', 'recruit'))
);
comment on table public.posts is '커뮤니티 글의 목록에 보이는 부분(0126). 비밀글도 제목까지는 보인다 — 본문은 post_bodies. 쓰기는 RPC 전용.';
create index posts_created_idx on public.posts (created_at desc);
create index posts_category_idx on public.posts (category, created_at desc);
create index posts_author_idx on public.posts (author_id);
create index posts_match_idx on public.posts (match_id) where match_id is not null;

create table public.post_bodies (
    post_id uuid primary key references public.posts(id) on delete cascade,
    body    text not null check (char_length(body) between 1 and 4000)
);
comment on table public.post_bodies is '커뮤니티 글의 본문(0126). 비밀글은 글쓴이와 비밀번호를 맞힌 사람만 읽는다(can_read_post).';

create table public.post_secrets (
    post_id       uuid primary key references public.posts(id) on delete cascade,
    password_hash text not null
);
comment on table public.post_secrets is '비밀글의 비밀번호(bcrypt, 0126). 정책 0개 — RPC 전용.';

create table public.post_unlocks (
    post_id    uuid not null references public.posts(id) on delete cascade,
    user_id    uuid not null references public.users(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);
comment on table public.post_unlocks is '비밀글을 연 사람(0126). 비밀번호를 바꾸면 비운다. 정책 0개 — RPC 전용.';

create table public.post_comments (
    id         uuid primary key default gen_random_uuid(),
    post_id    uuid not null references public.posts(id) on delete cascade,
    author_id  uuid references public.users(id) on delete set null,
    body       text not null check (char_length(body) between 1 and 500 and body = btrim(body)),
    hidden_at  timestamptz,
    created_at timestamptz not null default clock_timestamp()
);
comment on table public.post_comments is '커뮤니티 댓글(0126). 그 글을 읽을 수 있는 회원만 읽는다 — 쓰기는 RPC 전용.';
create index post_comments_post_idx on public.post_comments (post_id, created_at);
create index post_comments_author_idx on public.post_comments (author_id);

-- ─── 2. 본문·댓글을 읽을 수 있는가 ───────────────────────────────────────────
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
          and (not p.is_secret
               or p.author_id = (select auth.uid())
               or exists (select 1 from public.post_unlocks u
                          where u.post_id = p.id and u.user_id = (select auth.uid())))
    );
$$;
revoke all on function public.can_read_post(uuid) from public, anon;
grant execute on function public.can_read_post(uuid) to authenticated;

-- ─── 3. RLS ──────────────────────────────────────────────────────────────────
alter table public.posts enable row level security;
alter table public.post_bodies enable row level security;
alter table public.post_secrets enable row level security;
alter table public.post_unlocks enable row level security;
alter table public.post_comments enable row level security;

-- 목록: 숨긴 글은 글쓴이에게만, 차단한(당한) 사람의 글은 서로 안 보인다. 공지는 차단과 상관없이 보인다.
-- `author_id is null`을 먼저 본다 — null <> all(...)은 null이라 행이 사라진다.
create policy posts_select on public.posts
    for select to authenticated using (
        (hidden_at is null or author_id = (select auth.uid()))
        and (category = 'notice' or author_id is null
             or author_id <> all ((select public.block_peer_ids())::uuid[])));
create policy post_bodies_select on public.post_bodies
    for select to authenticated using (public.can_read_post(post_id));
create policy post_comments_select on public.post_comments
    for select to authenticated using (
        public.can_read_post(post_id)
        and (hidden_at is null or author_id = (select auth.uid()))
        and (author_id is null or author_id <> all ((select public.block_peer_ids())::uuid[])));

revoke all on public.posts, public.post_bodies, public.post_secrets, public.post_unlocks, public.post_comments from anon, authenticated;
grant select on public.posts, public.post_bodies, public.post_comments to authenticated;

-- ─── 4. 알림 타입 추가(15 → 16) ──────────────────────────────────────────────
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    'game_recorded', 'game_updated', 'game_deleted',
    'post_commented'));

-- ─── 5. 글의 입력 검사(내부) — 만들기와 고치기가 함께 쓴다 ───────────────────
-- 말머리·제목·본문·연결 매칭을 확인한다. p_keep_match = 고치기 전부터 붙어 있던 매칭(그대로 두는 것은 확정된 뒤에도 된다).
create or replace function public.assert_post_input(
    p_uid uuid, p_category text, p_title text, p_body text, p_match_id uuid, p_keep_match uuid default null
)
returns void
language plpgsql stable security definer
set search_path = public
as $$
begin
    if p_category is null or p_category not in ('free', 'sub', 'recruit', 'request', 'notice') then
        raise exception 'invalid_post_category';
    end if;
    if p_category = 'notice' and not public.is_admin() then raise exception 'not_admin'; end if;
    if char_length(btrim(coalesce(p_title, ''))) not between 1 and 60 then raise exception 'invalid_post_title'; end if;
    if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then raise exception 'invalid_post_body'; end if;
    if p_match_id is not null then
        if p_category not in ('sub', 'recruit') then raise exception 'post_match_not_allowed'; end if;
        if p_match_id is distinct from p_keep_match and not exists (
            select 1 from public.matches m
            where m.id = p_match_id and m.host_id = p_uid and m.confirmed_at is null
        ) then
            raise exception 'post_match_not_allowed';
        end if;
    end if;
end;
$$;
revoke all on function public.assert_post_input(uuid, text, text, text, uuid, uuid) from public, anon, authenticated;

-- ─── 6. 글쓰기 ───────────────────────────────────────────────────────────────
create or replace function public.create_post(
    p_category text, p_title text, p_body text, p_match_id uuid default null, p_password text default null
)
returns uuid
language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
    v_uid uuid := public.assert_can_write();
    v_hash text;
    v_id uuid;
begin
    perform public.assert_post_input(v_uid, p_category, p_title, p_body, p_match_id);
    if p_password is not null then
        if p_category = 'notice' then raise exception 'post_secret_not_allowed'; end if;
        v_hash := public.hash_match_password(p_password);
    end if;
    perform public.throttle_hit('post_create', 5, interval '10 minutes');

    insert into public.posts (author_id, category, title, match_id, is_secret)
    values (v_uid, p_category, btrim(p_title), p_match_id, v_hash is not null)
    returning id into v_id;
    insert into public.post_bodies (post_id, body) values (v_id, btrim(p_body));
    if v_hash is not null then
        insert into public.post_secrets (post_id, password_hash) values (v_id, v_hash);
    end if;
    return v_id;
end;
$$;
revoke execute on function public.create_post(text, text, text, uuid, text) from public, anon;
grant execute on function public.create_post(text, text, text, uuid, text) to authenticated;

-- ─── 7. 글 고치기 — 글쓴이만. 숨긴 글은 고칠 수 없다 ─────────────────────────
-- p_secret = 비밀글로 둘 것인가. 비밀글을 유지하면서 p_password가 null이면 비밀번호는 그대로,
-- 새 비밀번호를 주면 지금까지 연 사람을 비운다(다시 넣어야 읽는다). p_secret = false면 비밀번호를 지운다.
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
    if v_post.author_id is distinct from v_uid then raise exception 'not_post_owner'; end if;
    if v_post.hidden_at is not null then raise exception 'post_hidden'; end if;
    perform public.assert_post_input(v_uid, p_category, p_title, p_body, p_match_id, v_post.match_id);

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
revoke execute on function public.update_post(uuid, text, text, text, uuid, boolean, text) from public, anon;
grant execute on function public.update_post(uuid, text, text, text, uuid, boolean, text) to authenticated;

-- ─── 8. 글 지우기 — 글쓴이 ∨ 관리자. 댓글·본문은 cascade, 그 글의 댓글 알림도 치운다 ──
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
    if v_post.author_id is distinct from v_uid and not public.is_admin() then raise exception 'not_post_owner'; end if;
    delete from public.notifications where dedupe_key = 'post_commented:' || p_post_id;
    delete from public.posts where id = p_post_id;
end;
$$;
revoke execute on function public.delete_post(uuid) from public, anon;
grant execute on function public.delete_post(uuid) to authenticated;

-- ─── 9. 비밀글 열기 ──────────────────────────────────────────────────────────
-- 틀려도 raise하지 않고 status를 돌려준다 — raise하면 같은 트랜잭션의 시도 횟수도 되돌아가 제한이 걸리지 않는다(0099와 같다).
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
      and (p.author_id is null or p.author_id <> all (public.block_peer_ids()));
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
revoke execute on function public.unlock_post(uuid, text) from public, anon;
grant execute on function public.unlock_post(uuid, text) to authenticated;

-- ─── 10. 댓글 쓰기 — 그 글을 읽을 수 있는 회원 ───────────────────────────────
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
    if v_post.author_id is not null and v_post.author_id <> v_uid then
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
revoke execute on function public.add_post_comment(uuid, text) from public, anon;
grant execute on function public.add_post_comment(uuid, text) to authenticated;

-- ─── 11. 댓글 지우기 — 작성자 ∨ 관리자 ───────────────────────────────────────
create or replace function public.delete_post_comment(p_comment_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_comment public.post_comments;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_comment from public.post_comments where id = p_comment_id for update;
    if not found then return; end if;   -- 이미 지워졌으면 조용히 통과
    if v_comment.author_id is distinct from v_uid and not public.is_admin() then
        raise exception 'not_post_comment_owner';
    end if;
    delete from public.post_comments where id = p_comment_id;
    -- 숨긴 댓글은 숨길 때 이미 수에서 뺐다(0128)
    if v_comment.hidden_at is null then
        update public.posts set comment_count = greatest(comment_count - 1, 0) where id = v_comment.post_id;
    end if;
end;
$$;
revoke execute on function public.delete_post_comment(uuid) from public, anon;
grant execute on function public.delete_post_comment(uuid) to authenticated;

