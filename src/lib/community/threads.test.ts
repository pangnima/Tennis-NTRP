import { describe, expect, it } from 'vitest'

import type { PostComment } from '@/lib/community/post'
import { buildCommentThreads, latestThreads } from '@/lib/community/threads'

const c = (id: string, at: string, parentId: string | null = null): PostComment => ({
    id, body: id, hidden: false, author: null, createdAt: `2026-12-24T${at}:00Z`, parentId,
})

describe('댓글 묶음', () => {
    it('답글은 제 원댓글 아래에 오래된 순으로 선다', () => {
        const threads = buildCommentThreads([c('a', '10:00'), c('b', '10:05'), c('a1', '10:10', 'a'), c('a2', '10:20', 'a')])
        expect(threads.map((t) => [t.root?.id, t.replies.map((r) => r.id)])).toEqual([['a', ['a1', 'a2']], ['b', []]])
    })

    it('볼 수 없는 원댓글의 답글은 빈 머리 아래 남는다 — 자리는 첫 답글의 시각', () => {
        const threads = buildCommentThreads([c('a', '10:00'), c('x1', '10:03', 'x'), c('b', '10:05'), c('x2', '10:30', 'x')])
        expect(threads.map((t) => t.key)).toEqual(['a', 'x', 'b'])
        expect(threads[1].root).toBeNull()
        expect(threads[1].replies.map((r) => r.id)).toEqual(['x1', 'x2'])
    })

    it('댓글이 없으면 묶음도 없다', () => {
        expect(buildCommentThreads([])).toEqual([])
    })
})

describe('최근 묶음', () => {
    it('묶음 단위로 뒤에서 자른다 — 답글은 제 원댓글과 함께 남는다', () => {
        const threads = buildCommentThreads([c('a', '10:00'), c('b', '10:05'), c('a1', '10:10', 'a'), c('d', '10:20')])
        expect(latestThreads(threads, 2).map((t) => t.key)).toEqual(['b', 'd'])
        expect(latestThreads(threads, 9).map((t) => t.key)).toEqual(['a', 'b', 'd'])
    })
})
