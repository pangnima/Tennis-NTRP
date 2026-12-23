'use client'

import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { deletePostCommentAction } from '@/lib/actions/community'
import { withHonorific } from '@/lib/profile/nickname'

/** 댓글 [삭제] — 쓴 사람과 관리자에게만 그린다. 되돌릴 수 없어 한 번 묻는다. 원댓글이면 답글도 함께 지워져 그 수를 말한다(0141) */
export function PostCommentDeleteButton({ commentId, authorName, replyCount = 0 }: { commentId: string; authorName: string; replyCount?: number }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="xs" variant="ghost" tone="destructive" ariaLabel={`${withHonorific(authorName)}의 댓글 삭제`}
            title="댓글을 지울까요?" description={replyCount > 0 ? `답글 ${replyCount}개도 함께 지워집니다. 지운 댓글은 되돌릴 수 없습니다.` : '지운 댓글은 되돌릴 수 없습니다.'} confirmLabel="삭제"
            onConfirm={() => run(() => deletePostCommentAction(commentId))}
        >
            삭제
        </ConfirmButton>
    )
}
