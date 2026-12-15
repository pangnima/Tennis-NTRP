import 'server-only'

import { parseCategory, type PostCategory } from '@/lib/community/categories'
import { PINNED_NOTICES, titlePattern, type PostAuthor, type PostComment, type PostDetail, type PostListItem } from '@/lib/community/post'
import { memberLabel } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

const AUTHOR = 'id, name, nickname, profile_image, deleted_at, message_policy'
const POST_COLUMNS = `id, category, title, is_secret, match_id, comment_count, hidden_at, created_at, updated_at, author:users!posts_author_id_fkey(${AUTHOR})`

type AuthorRow = {
    id: string; name: string; nickname: string | null; profile_image: string | null; deleted_at: string | null; message_policy: string
} | null
type PostRow = {
    id: string; category: string; title: string; is_secret: boolean; match_id: string | null; comment_count: number
    hidden_at: string | null; created_at: string; updated_at: string | null; author: AuthorRow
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
        title: row.title,
        isSecret: row.is_secret,
        matchId: row.match_id,
        commentCount: row.comment_count,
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
 */
export async function fetchPostList(
    viewerId: string, filter: { category: PostCategory | null; q: string; limit: number },
): Promise<{ posts: PostListItem[]; hasMore: boolean }> {
    const supabase = await createClient()
    let query = supabase.from('posts').select(POST_COLUMNS)
    query = filter.category ? query.eq('category', filter.category) : query.neq('category', 'notice')
    if (filter.q) query = query.ilike('title', titlePattern(filter.q))
    const { data } = await query.order('created_at', { ascending: false }).limit(filter.limit + 1)
    const rows = (data ?? []) as PostRow[]
    return { posts: rows.slice(0, filter.limit).map((r) => toPostItem(r, viewerId)), hasMore: rows.length > filter.limit }
}

/** 「전체」 탭 맨 위에 고정하는 공지 — 최근 것부터 */
export async function fetchPinnedNotices(viewerId: string): Promise<PostListItem[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('posts').select(POST_COLUMNS).eq('category', 'notice')
        .order('created_at', { ascending: false }).limit(PINNED_NOTICES)
    return ((data ?? []) as PostRow[]).map((r) => toPostItem(r, viewerId))
}

/** 홈의 「커뮤니티 최근 글」 — 공지를 포함한 최근 글 몇 줄 */
export async function fetchRecentPosts(viewerId: string, limit: number): Promise<PostListItem[]> {
    const supabase = await createClient()
    const { data } = await supabase.from('posts').select(POST_COLUMNS).order('created_at', { ascending: false }).limit(limit)
    return ((data ?? []) as PostRow[]).map((r) => toPostItem(r, viewerId))
}

/**
 * 글 한 건 — 없거나 · 숨겼거나 · 차단으로 안 보이면 null(셋을 가르지 않는다).
 * 잠긴 비밀글은 본문 행이 오지 않아 `body === null`이다(제목까지만).
 */
export async function fetchPost(viewerId: string, postId: string): Promise<PostDetail | null> {
    const supabase = await createClient()
    const [postRes, bodyRes] = await Promise.all([
        supabase.from('posts').select(POST_COLUMNS).eq('id', postId).maybeSingle(),
        supabase.from('post_bodies').select('body').eq('post_id', postId).maybeSingle(),
    ])
    if (!postRes.data) return null
    return { ...toPostItem(postRes.data as PostRow, viewerId), body: bodyRes.data?.body ?? null }
}

/** 댓글 — 최근 `limit`개를 오래된 순으로 + 전체 수. 글을 읽을 수 없으면 RLS가 0행을 준다 */
export async function fetchPostComments(postId: string, limit: number, viewerId: string): Promise<{ comments: PostComment[]; total: number }> {
    const supabase = await createClient()
    const { data, count } = await supabase
        .from('post_comments')
        .select(`id, body, hidden_at, created_at, author:users!post_comments_author_id_fkey(${AUTHOR})`, { count: 'exact' })
        .eq('post_id', postId)
        .order('created_at', { ascending: false })
        .limit(limit)
    const comments = (data ?? []).map((row): PostComment => ({
        id: row.id, body: row.body, hidden: row.hidden_at != null,
        author: toPostAuthor(row.author as AuthorRow, viewerId), createdAt: row.created_at,
    }))
    return { comments: comments.reverse(), total: count ?? comments.length }
}
