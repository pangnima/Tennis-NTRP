-- 20261223122450 0141_post_comment_replies
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-23
-- 0141 커뮤니티 대댓글 — 한 단계 (12-24)
--
-- 댓글에 **답글**을 단다. 한 단계뿐이다(답글에는 답글을 달 수 없다 — 좁은 화면에서 들여쓰기가 한 번을 넘지 않게).
-- 더하기만 한다: 댓글을 쓰는 기존 함수 `add_post_comment`는 그대로 두고 답글의 문 `add_post_reply`를 따로 둔다.
--
--   · `post_comments.parent_id` — null = 원댓글, 값 = 그 원댓글의 답글. 원댓글을 지우면 답글도 함께 지워진다(cascade, 오너 결정 12-24).
--   · 답글의 자격: 그 글을 읽을 수 있고(`can_read_post`) + **부모 댓글을 내가 볼 수 있어야** 한다 — 숨긴 댓글 · 나와 차단 관계인 사람의
--     댓글에는 달 수 없다(이 함수는 RLS 밖에서 돌아 따로 확인한다). 없는 댓글과 가르지 않고 `comment_not_found` 하나.
--   · 알림은 타입을 늘리지 않는다 — `post_commented`에 `reply: true`(+ `commentId`)를 얹는다. 원댓글 쓴 사람에게는 「내 댓글에 답글」,
--     글쓴이에게는 평소의 「내 글에 새 댓글」. **두 사람이 같으면 한 건**(답글 쪽)이고, 멱등 키는 그대로 글마다 안 읽은 1건이다.
--   · `posts.comment_count`는 원댓글 + 답글. 원댓글을 지우면 함께 지워지는 **보이는 답글 수**만큼 더 뺀다(`delete_post_comment`).

alter table public.post_comments
    add column parent_id uuid references public.post_comments(id) on delete cascade;
create index post_comments_parent_idx on public.post_comments (parent_id, created_at) where parent_id is not null;

-- ─── 1. 답글 쓰기 ────────────────────────────────────────────────────────────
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

    if v_parent_author is not null then
        delete from public.notifications where dedupe_key = v_key and user_id = v_parent_author and read_at is not null;
        perform public.send_notifications(
            array[v_parent_author], 'post_commented', null, null, v_uid,
            jsonb_strip_nulls(jsonb_build_object(
                'postId', v_post.id, 'postTitle', v_post.title, 'actorName', v_actor, 'reply', true, 'commentId', v_id)),
            v_key);
    end if;
    -- 글쓴이 — 원댓글 쓴 사람과 같으면 위의 한 건으로 끝난다
    if v_post.author_id is not null and v_post.author_id <> v_uid and v_post.author_id is distinct from v_parent_author then
        delete from public.notifications where dedupe_key = v_key and user_id = v_post.author_id and read_at is not null;
        perform public.send_notifications(
            array[v_post.author_id], 'post_commented', null, null, v_uid,
            jsonb_strip_nulls(jsonb_build_object('postId', v_post.id, 'postTitle', v_post.title, 'actorName', v_actor)),
            v_key);
    end if;
    return v_id;
end;
$$;
revoke execute on function public.add_post_reply(uuid, text) from public, anon;
grant execute on function public.add_post_reply(uuid, text) to authenticated;

-- ─── 2. 댓글 지우기 — 원댓글이면 답글도 함께(cascade). 댓글 수는 보이는 답글만큼 더 뺀다 ──
create or replace function public.delete_post_comment(p_comment_id uuid)
returns void
language plpgsql volatile security definer
set search_path = public
as $$
declare
    v_uid uuid := auth.uid();
    v_comment public.post_comments;
    v_gone integer;
begin
    if v_uid is null then raise exception 'not_authenticated'; end if;
    select * into v_comment from public.post_comments where id = p_comment_id for update;
    if not found then return; end if;   -- 이미 지워졌으면 조용히 통과
    if v_comment.author_id is distinct from v_uid and not public.is_admin() then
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
revoke execute on function public.delete_post_comment(uuid) from public, anon;
grant execute on function public.delete_post_comment(uuid) to authenticated;
