import 'server-only'

import type { MatchComment, SystemCommentPayload } from '@/lib/matches/comments'
import { createClient } from '@/lib/supabase/server'

/**
 * 매칭 댓글 — **최근 `limit`개를 오래된 순으로**(읽는 순서) + 전체 수. 참가 회원이 아니면 RLS가 0행을 준다.
 * 작성자는 공개 컬럼만 읽는다(`users`는 컬럼 권한 — 0110).
 */
export async function fetchMatchComments(matchId: string, limit: number): Promise<{ comments: MatchComment[]; total: number }> {
    const supabase = await createClient()
    const { data, count } = await supabase
        .from('match_comments')
        .select('id, kind, body, event, payload, created_at, author:users!match_comments_author_id_fkey(id, name, nickname, profile_image, deleted_at)', { count: 'exact' })
        .eq('match_id', matchId)
        .order('created_at', { ascending: false })
        .limit(limit)
    const comments = (data ?? []).map((row): MatchComment => ({
        id: row.id,
        kind: row.kind === 'system' ? 'system' : 'user',
        body: row.body ?? undefined,
        event: row.event ?? undefined,
        payload: (row.payload ?? {}) as SystemCommentPayload,
        author: row.author
            ? {
                id: row.author.id, name: row.author.name, nickname: row.author.nickname,
                profileImage: row.author.profile_image ?? undefined, deleted: row.author.deleted_at != null,
            }
            : null,
        createdAt: row.created_at,
    }))
    return { comments: comments.reverse(), total: count ?? comments.length }
}
