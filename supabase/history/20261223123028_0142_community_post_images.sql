-- 20261223123028 0142_community_post_images
-- replayed from supabase_migrations.schema_migrations (dev xiwwbgltkbvxdzxxxoba), 2026-12-23
-- 0142 커뮤니티 사진 첨부 (12-24)
--
-- 글에 사진을 **3장까지** 붙인다. 브라우저가 줄인 파일(긴 변 1280px · 1MB 이하 · webp/jpeg)을 Storage에 바로 올리고,
-- 글에는 그 경로만 적는다. 더하기만 한다: `create_post` · `update_post`는 그대로 두고 사진의 문 `set_post_images`를 따로 둔다
-- (옛 앱이 글을 고쳐도 사진이 지워지지 않는다).
--
--   · 버킷 `community-images`는 **비공개**(오너 결정 12-24) — 주소만 알아서는 볼 수 없다. 읽는 문은 본문과 같다:
--     `post_bodies`의 RLS(`can_read_post`)를 지나 그 경로가 보이는 회원만 파일을 받는다. 숨긴 글 · 차단 · 잠긴 비밀글이
--     한 규칙으로 닫혀 「비밀글에는 사진을 못 붙인다」 같은 예외가 필요 없다. 화면은 서명 주소(1시간)로 그린다.
--   · 경로는 `post_bodies.image_paths`(본문 곁 — `posts`는 잠긴 비밀글도 목록에 보이는 테이블이다),
--     목록의 사진 아이콘이 읽는 장수만 `posts.image_count`.
--   · 올리기 · 지우기는 제 폴더(`<내 id>/…`)에만. 글을 지운 뒤의 파일은 앱이 지운다(best-effort) — 관리자가 지운 남의 글과
--     저장에 실패한 글의 파일은 남는다(아무도 읽지 못한다. 정기 정리는 후보).
--   · 신고 스냅샷에는 「사진 N장」(`imageCount`)만 남긴다 — 사진은 관리자가 그 글을 열어 본다.

alter table public.post_bodies
    add column image_paths text[] not null default '{}'
    constraint post_bodies_image_paths_max check (cardinality(image_paths) <= 3);
alter table public.posts
    add column image_count smallint not null default 0
    constraint posts_image_count_range check (image_count between 0 and 3);
create index post_bodies_image_paths_idx on public.post_bodies using gin (image_paths);

-- ─── 1. 버킷 + 정책 ──────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-images', 'community-images', false, 1048576, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "community_images_insert" on storage.objects for insert to authenticated
    with check (bucket_id = 'community-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "community_images_delete" on storage.objects for delete to authenticated
    using (bucket_id = 'community-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- 읽기 = 내 폴더(올린 직후 · 지울 때) ∨ 내가 읽을 수 있는 글에 붙은 파일(안쪽 조회가 `post_bodies`의 RLS를 지난다)
create policy "community_images_select" on storage.objects for select to authenticated
    using (bucket_id = 'community-images' and (
        (storage.foldername(name))[1] = (select auth.uid())::text
        or exists (select 1 from public.post_bodies b where b.image_paths @> array[objects.name])));

-- ─── 2. 글의 사진 정하기 — 글쓴이만. 빠진 경로를 돌려준다(앱이 그 파일을 지운다) ──────────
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
revoke execute on function public.set_post_images(uuid, text[]) from public, anon;
grant execute on function public.set_post_images(uuid, text[]) to authenticated;

-- ─── 3. 신고 스냅샷 — 글이면 「사진 N장」(`imageCount`, 0장이면 싣지 않는다) ─────────────
create or replace function public.report_target(p_kind text, p_target_id uuid)
returns table(author_id uuid, snapshot jsonb)
language sql stable security definer
set search_path = public
as $$
    select p.author_id, jsonb_strip_nulls(jsonb_build_object(
        'title', p.title, 'body', b.body, 'category', p.category, 'postId', p.id,
        'imageCount', nullif(p.image_count, 0),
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
revoke execute on function public.report_target(text, uuid) from public, anon;
