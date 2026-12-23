import type { PostComment } from '@/lib/community/post'

/**
 * 댓글 묶음 — 원댓글 하나와 그 답글들(한 단계뿐, 0141).
 * `root === null`은 **볼 수 없는 원댓글**이다(숨겼거나 차단 관계) — 답글은 「볼 수 없는 댓글입니다」 한 줄 아래에 그대로 남는다(오너 결정 12-24).
 */
export type CommentThread = { key: string; root: PostComment | null; replies: PostComment[] }

/**
 * 오래된 순 댓글을 묶음으로 — 순서는 원댓글의 시각(볼 수 없는 원댓글은 첫 답글의 시각)이다.
 * 답글은 받은 순서(오래된 순) 그대로 선다.
 */
export function buildCommentThreads(comments: PostComment[]): CommentThread[] {
    const threads = new Map<string, CommentThread & { at: string }>()
    for (const c of comments) {
        if (c.parentId != null) continue
        threads.set(c.id, { key: c.id, root: c, replies: [], at: c.createdAt })
    }
    for (const c of comments) {
        if (c.parentId == null) continue
        const thread = threads.get(c.parentId)
        if (thread) thread.replies.push(c)
        else threads.set(c.parentId, { key: c.parentId, root: null, replies: [c], at: c.createdAt })
    }
    return [...threads.values()]
        .sort((a, b) => a.at.localeCompare(b.at))
        .map(({ key, root, replies }) => ({ key, root, replies }))
}

/** 최근 묶음 `limit`개 — 「이전 댓글 더 보기」는 묶음 단위로 늘린다(답글이 중간에 끊기지 않게) */
export function latestThreads(threads: CommentThread[], limit: number): CommentThread[] {
    return threads.slice(-Math.max(limit, 1))
}
