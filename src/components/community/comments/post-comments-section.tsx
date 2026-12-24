import { ActionButton } from '@/components/common/action-button'
import { PostCommentForm } from '@/components/community/comments/post-comment-form'
import { PostCommentThread } from '@/components/community/comments/post-comment-thread'
import type { PostComment } from '@/lib/community/post'
import { buildCommentThreads } from '@/lib/community/threads'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'

type Props = {
    postId: string
    postAuthorId: string | null
    comments: PostComment[]
    total: number
    viewerId: string
    isAdmin: boolean
    /** 남의 댓글을 지울 수 있나 — 관리자, 클럽 글이면 클럽장 · 운영진도(0153) */
    canModerate: boolean
    /** 운영자가 숨긴 글 — 댓글을 더 받지 않는다 */
    closed: boolean
    /** 더 있으면 [이전 댓글 더 보기]가 갈 주소(`?c=`) */
    moreHref: string | null
    /** 아직 안 보인 댓글 수(원댓글 + 답글) */
    remaining: number
}

/**
 * 글의 「댓글」 — 글을 읽을 수 있는 회원이면 쓴다(비밀글은 연 사람만). 실시간이 아니라 새로 그릴 때 읽는다.
 * 한 장의 목록: [이전 댓글 더 보기] → 오래된 순 댓글 묶음(원댓글 + 답글, 0141) → 맨 아래 입력. 지우는 손은 쓴 사람과 관리자(클럽 글은 클럽장 · 운영진도, 0153), 남의 댓글에는 [신고](관리자는 [숨기기]).
 */
export function PostCommentsSection({ postId, postAuthorId, comments, total, viewerId, isAdmin, canModerate, closed, moreHref, remaining }: Props) {
    const threads = buildCommentThreads(comments)
    return (
        <section id="comments" className="scroll-mt-4 space-y-3">
            <h2 className={TYPO.h3}>댓글 {total}</h2>
            <div className={LIST_CARD}>
                {moreHref && (
                    <div className="flex justify-center p-2">
                        <ActionButton href={moreHref} scroll={false} size="sm" variant="ghost">이전 댓글 더 보기 · 남은 {remaining}개</ActionButton>
                    </div>
                )}
                {threads.length > 0 && (
                    <ul className="divide-y divide-border">
                        {threads.map((t) => (
                            <PostCommentThread key={t.key} thread={t} postId={postId} postAuthorId={postAuthorId} viewerId={viewerId} isAdmin={isAdmin} canModerate={canModerate} closed={closed} />
                        ))}
                    </ul>
                )}
                {!closed && <PostCommentForm postId={postId} />}
            </div>
        </section>
    )
}
