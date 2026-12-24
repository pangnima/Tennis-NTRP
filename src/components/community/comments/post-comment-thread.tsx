import { AdminHideButton } from '@/components/admin/admin-hide-button'
import { ReportButton } from '@/components/common/report-button'
import { PostCommentDeleteButton } from '@/components/community/comments/post-comment-delete-button'
import { PostCommentRow } from '@/components/community/comments/post-comment-row'
import { PostReplyForm } from '@/components/community/comments/post-reply-form'
import type { PostComment } from '@/lib/community/post'
import type { CommentThread } from '@/lib/community/threads'
import { TYPO } from '@/lib/design/tokens'
import { withHonorific } from '@/lib/profile/nickname'
import { cn } from '@/lib/utils'

type Props = {
    thread: CommentThread
    postId: string
    postAuthorId: string | null
    viewerId: string
    /** [숨기기] — 관리자만(신고 처리) */
    isAdmin: boolean
    /** 남의 댓글 [삭제] — 관리자, 클럽 글이면 클럽장 · 운영진도(0153) */
    canModerate: boolean
    /** 운영자가 숨긴 글 — 답글도 더 받지 않는다 */
    closed: boolean
}

/**
 * 댓글 묶음 한 칸 — 원댓글 → 한 번 들여 쓴 답글들 → [답글 달기](0141, 한 단계).
 * 볼 수 없는 원댓글(숨김 · 차단)은 「볼 수 없는 댓글입니다」 한 줄로 서고 답글은 그 아래 남는다 — 그 묶음에는 답글을 더 달 수 없다.
 */
export function PostCommentThread({ thread, postId, postAuthorId, viewerId, isAdmin, canModerate, closed }: Props) {
    const { root, replies } = thread
    const row = (c: PostComment, replyCount = 0) => {
        const mine = c.author?.id === viewerId
        return (
            <PostCommentRow
                key={c.id} comment={c} postId={postId} mine={mine} reply={c.parentId != null}
                byPostAuthor={c.author != null && c.author.id === postAuthorId}
                actions={(
                    <>
                        {!mine && <ReportButton kind="post_comment" targetId={c.id} />}
                        {isAdmin && !c.hidden && !mine && <AdminHideButton kind="post_comment" targetId={c.id} size="xs" />}
                        {(canModerate || mine) && <PostCommentDeleteButton commentId={c.id} authorName={c.author?.label ?? '알 수 없음'} replyCount={replyCount} />}
                    </>
                )}
            />
        )
    }
    return (
        <li>
            {root ? row(root, replies.length) : <p className={cn(TYPO.caption, 'px-4 py-3')}>볼 수 없는 댓글입니다</p>}
            {replies.length > 0 && (
                <ul aria-label="답글" className="ml-6 border-l border-border">
                    {replies.map((r) => <li key={r.id}>{row(r)}</li>)}
                </ul>
            )}
            {root && !root.hidden && !closed && (
                <div className="ml-6">
                    <PostReplyForm parentId={root.id} authorName={withHonorific(root.author?.label ?? '알 수 없음')} />
                </div>
            )}
        </li>
    )
}
