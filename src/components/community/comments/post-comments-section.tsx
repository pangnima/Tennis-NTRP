import { AdminHideButton } from '@/components/admin/admin-hide-button'
import { ActionButton } from '@/components/common/action-button'
import { ReportButton } from '@/components/common/report-button'
import { PostCommentDeleteButton } from '@/components/community/comments/post-comment-delete-button'
import { PostCommentForm } from '@/components/community/comments/post-comment-form'
import { PostCommentRow } from '@/components/community/comments/post-comment-row'
import type { PostComment } from '@/lib/community/post'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'

type Props = {
    postId: string
    postAuthorId: string | null
    comments: PostComment[]
    total: number
    viewerId: string
    isAdmin: boolean
    /** 운영자가 숨긴 글 — 댓글을 더 받지 않는다 */
    closed: boolean
    /** 더 있으면 [이전 댓글 더 보기]가 갈 주소(`?c=`) */
    moreHref: string | null
}

/**
 * 글의 「댓글」 — 글을 읽을 수 있는 회원이면 쓴다(비밀글은 연 사람만). 실시간이 아니라 새로 그릴 때 읽는다.
 * 한 장의 목록: [이전 댓글 더 보기] → 오래된 순 댓글 → 맨 아래 입력. 지우는 손은 쓴 사람과 관리자, 남의 댓글에는 [신고](관리자는 [숨기기]).
 */
export function PostCommentsSection({ postId, postAuthorId, comments, total, viewerId, isAdmin, closed, moreHref }: Props) {
    return (
        <section id="comments" className="scroll-mt-4 space-y-3">
            <h2 className={TYPO.h3}>댓글 {total}</h2>
            <div className={LIST_CARD}>
                {moreHref && (
                    <div className="flex justify-center p-2">
                        <ActionButton href={moreHref} scroll={false} size="sm" variant="ghost">이전 댓글 더 보기 · 남은 {total - comments.length}개</ActionButton>
                    </div>
                )}
                {comments.length > 0 && (
                    <ul className="divide-y divide-border">
                        {comments.map((c) => (
                            <PostCommentRow
                                key={c.id} comment={c} postId={postId} mine={c.author?.id === viewerId}
                                byPostAuthor={c.author != null && c.author.id === postAuthorId}
                                actions={(
                                    <>
                                        {c.author?.id !== viewerId && <ReportButton kind="post_comment" targetId={c.id} />}
                                        {isAdmin && !c.hidden && c.author?.id !== viewerId && <AdminHideButton kind="post_comment" targetId={c.id} size="xs" />}
                                        {(isAdmin || c.author?.id === viewerId) && <PostCommentDeleteButton commentId={c.id} authorName={c.author?.label ?? '알 수 없음'} />}
                                    </>
                                )}
                            />
                        ))}
                    </ul>
                )}
                {!closed && <PostCommentForm postId={postId} />}
            </div>
        </section>
    )
}
