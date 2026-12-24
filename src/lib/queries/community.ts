import 'server-only'

import { parseCategory, type PostCategory } from '@/lib/community/categories'
import { POST_IMAGE_BUCKET, POST_IMAGE_URL_TTL, type PostImage } from '@/lib/community/post-images'
import { buildCommentThreads, latestThreads } from '@/lib/community/threads'
import { PINNED_NOTICES, titlePattern, type PostAuthor, type PostComment, type PostDetail, type PostListItem } from '@/lib/community/post'
import { memberLabel } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

const AUTHOR = 'id, name, nickname, profile_image, deleted_at, message_policy'
// `club_id` · `club`(0153) — 클럽 글의 꼬리표. 클럽 글은 그 클럽 회원에게만 오므로(RLS) 이름도 함께 읽힌다
const POST_COLUMNS = `id, category, title, is_secret, match_id, comment_count, image_count, hidden_at, created_at, updated_at, club_id, club:clubs(name), author:users!posts_author_id_fkey(${AUTHOR})`

type AuthorRow = {
    id: string; name: string; nickname: string | null; profile_image: string | null; deleted_at: string | null; message_policy: string
} | null
type PostRow = {
    id: string; category: string; title: string; is_secret: boolean; match_id: string | null; comment_count: number; image_count: number
    hidden_at: string | null; created_at: string; updated_at: string | null; author: AuthorRow
    club_id: string | null; club: { name: string } | null
}

/**
 * 쓴 사람 — 게시판은 함께 친 적 없는 사람도 보는 자리라 실명을 가려 「닉네임(김*수)」로 만든다(매칭 리스트의 호스트 표기와 같다).
 * 가리는 곳은 여기(서버) — 실명은 클라이언트로 넘어가지 않는다. 탈퇴한 회원은 익명화된 이름 그대로다. 내 글·댓글은 실명(12-15 밤 — 나에게는 전체 이름).
 */
export function toPostAuthor(row: AuthorRow, viewerId: string): PostAuthor | null {
    if (!row) return null
    const deleted = row.deleted_at != null
    const nickname = deleted ? '' : (row.nickname ?? '')
    return {
        id: row.id,
        label: memberLabel({ name: row.name, nickname, deleted }, { self: row.id === viewerId }),
        nickname,
        profileImage: row.profile_image ?? undefined,
        deleted,
        messageOpen: !deleted && row.message_policy !== 'none',
    }
}

function toPostItem(row: PostRow, viewerId: string): PostListItem {
    return {
        id: row.id,
        category: parseCategory(row.category) ?? 'free',
        club: row.club_id ? { id: row.club_id, name: row.club?.name ?? '클럽' } : null,
        title: row.title,
        isSecret: row.is_secret,
        matchId: row.match_id,
        commentCount: row.comment_count,
        imageCount: row.image_count,
        hidden: row.hidden_at != null,
        author: toPostAuthor(row.author, viewerId),
        mine: row.author?.id === viewerId,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    }
}

/**
 * 글 목록 — 최근 글부터 `limit`개 + 더 있는지. 「전체」(category = null)는 공지를 뺀다(공지는 맨 위 고정 줄과 「공지」 탭이 맡는다).
 * 숨긴 글·차단한(당한) 사람의 글은 RLS가 거른다. 비밀글도 제목까지는 온다.
 * **게시판의 목록 셋(이것 · 고정 공지 · 홈의 최근 글)은 클럽 글을 뺀다**(`club_id is null`, 0153) — 클럽 회원에게는 RLS가 제 클럽의 글도 준다.
 */
export async function fetchPostList(
    viewerId: string, filter: { category: PostCategory | null; q: string; limit: number },
): Promise<{ posts: PostListItem[]; hasMore: boolean }> {
    const supabase = await createClient()
    let query = supabase.from('posts').select(POST_COLUMNS).is('club_id', null)
    // 「전체」에서 **찾을 때는 공지도 건다**(12-24) — 검색 중에는 고정 공지 줄이 없어, 공지 제목의 낱말을 찾으면 「없습니다」였다
    if (filter.category) query = query.eq('category', filter.category)
    else if (!filter.q) query = query.neq('category', 'notice')
    if (filter.q) query = query.ilike('title', titlePattern(filter.q))
    const { data } = await query.order('created_at', { ascending: false }).limit(filter.limit + 1)
    const rows = (data ?? []) as PostRow[]
    return { posts: rows.slice(0, filter.limit).map((r) => toPostItem(r, viewerId)), hasMore: rows.length > filter.limit }
}

/** 「전체」 탭 맨 위에 고정하는 공지 — 최근 것부터 */
export async function fetchPinnedNotices(viewerId: string): Promise<PostListItem[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('posts').select(POST_COLUMNS).is('club_id', null).eq('category', 'notice')
        .order('created_at', { ascending: false }).limit(PINNED_NOTICES)
    return ((data ?? []) as PostRow[]).map((r) => toPostItem(r, viewerId))
}

/** 홈의 「커뮤니티 최근 글」 — 공지를 포함한 최근 글 몇 줄 */
export async function fetchRecentPosts(viewerId: string, limit: number): Promise<PostListItem[]> {
    const supabase = await createClient()
    const { data } = await supabase.from('posts').select(POST_COLUMNS).is('club_id', null).order('created_at', { ascending: false }).limit(limit)
    return ((data ?? []) as PostRow[]).map((r) => toPostItem(r, viewerId))
}

/**
 * 클럽의 글 탭(0153) — 맨 위에 고정하는 최근 공지 + 그 아래 최근 글부터 `limit`개 + 더 있는지.
 * 고정한 공지는 아래 목록에서 뺀다(같은 글을 두 번 세우지 않는다) — 지난 공지는 목록에 날짜순으로 섞여 남는다(공지 탭을 따로 두지 않는다).
 * 클럽 회원이 아니면 RLS가 빈 목록을 준다. 두 조회는 한 물결이다(고정할 공지만큼 넉넉히 읽어 여기서 뺀다).
 */
export async function fetchClubPosts(
    viewerId: string, clubId: string, limit: number,
): Promise<{ notices: PostListItem[]; posts: PostListItem[]; hasMore: boolean }> {
    const supabase = await createClient()
    const list = () => supabase.from('posts').select(POST_COLUMNS).eq('club_id', clubId).order('created_at', { ascending: false })
    const [pinned, recent] = await Promise.all([list().eq('category', 'notice').limit(PINNED_NOTICES), list().limit(limit + PINNED_NOTICES + 1)])
    const notices = ((pinned.data ?? []) as PostRow[]).map((r) => toPostItem(r, viewerId))
    const pinnedIds = new Set(notices.map((n) => n.id))
    const rest = ((recent.data ?? []) as PostRow[]).filter((r) => !pinnedIds.has(r.id))
    return { notices, posts: rest.slice(0, limit).map((r) => toPostItem(r, viewerId)), hasMore: rest.length > limit }
}

/**
 * 글 한 건 — 없거나 · 숨겼거나 · 차단으로 안 보이면 null(셋을 가르지 않는다).
 * 잠긴 비밀글은 본문 행이 오지 않아 `body === null`이다(제목까지만).
 */
export async function fetchPost(viewerId: string, postId: string): Promise<PostDetail | null> {
    const supabase = await createClient()
    const [postRes, bodyRes] = await Promise.all([
        supabase.from('posts').select(POST_COLUMNS).eq('id', postId).maybeSingle(),
        supabase.from('post_bodies').select('body, image_paths').eq('post_id', postId).maybeSingle(),
    ])
    if (!postRes.data) return null
    // 사진은 비공개 버킷이라 서명 주소로 그린다(0142) — 본문을 읽을 수 있는 회원에게만 경로가 오고, 서명도 그 회원에게만 된다
    const paths = bodyRes.data?.image_paths ?? []
    const signed = paths.length > 0
        ? (await supabase.storage.from(POST_IMAGE_BUCKET).createSignedUrls(paths, POST_IMAGE_URL_TTL)).data ?? []
        : []
    const images = signed.flatMap((s): PostImage[] => (s.signedUrl && s.path ? [{ path: s.path, url: s.signedUrl }] : []))
    return { ...toPostItem(postRes.data as PostRow, viewerId), body: bodyRes.data?.body ?? null, images }
}

const COMMENT_COLUMNS = `id, body, hidden_at, created_at, parent_id, author:users!post_comments_author_id_fkey(${AUTHOR})`

/** 한 글에서 한 번에 읽는 댓글의 상한 — 묶음은 읽은 뒤에 자른다 */
const COMMENTS_FETCH_MAX = 1000

/**
 * 댓글 — **최근 묶음 `limit`개**(원댓글 + 그 답글)를 오래된 순으로 + 전체 수 + 아직 안 보인 수(0141).
 * 묶음 단위로 잘라 답글이 중간에 끊기지 않는다. 글을 읽을 수 없으면 RLS가 0행을 준다.
 * 원댓글이 오지 않는 답글은 볼 수 없는 원댓글(숨김 · 차단)의 것이라 화면이 「볼 수 없는 댓글입니다」 아래에 그린다.
 */
export async function fetchPostComments(postId: string, limit: number, viewerId: string): Promise<{ comments: PostComment[]; total: number; remaining: number }> {
    const supabase = await createClient()
    const { data, count } = await supabase
        .from('post_comments')
        .select(COMMENT_COLUMNS, { count: 'exact' })
        .eq('post_id', postId)
        // 최근 것부터 읽어 뒤집는다 — 오래된 순으로 자르면 상한을 넘는 글에서 **가장 새 댓글**이 영영 안 보인다(12-24)
        .order('created_at', { ascending: false })
        .limit(COMMENTS_FETCH_MAX)
    const all = (data ?? []).reverse().map((row): PostComment => ({
        id: row.id, body: row.body, hidden: row.hidden_at != null, parentId: row.parent_id,
        author: toPostAuthor(row.author as AuthorRow, viewerId), createdAt: row.created_at,
    }))
    const comments = latestThreads(buildCommentThreads(all), limit).flatMap((t) => (t.root ? [t.root, ...t.replies] : t.replies))
    const total = count ?? all.length
    return { comments, total, remaining: Math.max(total - comments.length, 0) }
}
