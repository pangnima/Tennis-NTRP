'use client'

import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { deletePostCommentAction } from '@/lib/actions/community'
import { withHonorific } from '@/lib/profile/nickname'

/** 댓글 [삭제] — 쓴 사람과 관리자에게만 그린다. 되돌릴 수 없어 한 번 묻는다 */
export function PostCommentDeleteButton({ commentId, authorName }: { commentId: string; authorName: string }) {
    const run = useActionRun()
    return (
        <ConfirmButton
            size="xs" variant="ghost" tone="destructive" ariaLabel={`${withHonorific(authorName)}의 댓글 삭제`}
            title="댓글을 지울까요?" description="지운 댓글은 되돌릴 수 없습니다." confirmLabel="삭제"
            onConfirm={() => run(() => deletePostCommentAction(commentId))}
        >
            삭제
        </ConfirmButton>
    )
}
