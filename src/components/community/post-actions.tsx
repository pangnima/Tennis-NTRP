'use client'

import { ActionButton } from '@/components/common/action-button'
import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { deletePostAction } from '@/lib/actions/community'

/** 글의 [수정]·[삭제] — 수정은 글쓴이만(숨긴 글은 못 고친다), 삭제는 글쓴이와 관리자. 지우면 목록으로 간다 */
export function PostActions({ postId, canEdit, canDelete }: { postId: string; canEdit: boolean; canDelete: boolean }) {
    const run = useActionRun()
    return (
        <>
            {canEdit && <ActionButton href={`/community/${postId}/edit`} size="sm" variant="outline">수정</ActionButton>}
            {canDelete && (
                <ConfirmButton
                    size="sm" variant="outline" tone="destructive"
                    title="글을 지울까요?" description="글과 댓글이 함께 지워지고 되돌릴 수 없습니다." confirmLabel="삭제"
                    onConfirm={() => run(() => deletePostAction(postId), '/community')}
                >
                    삭제
                </ConfirmButton>
            )}
        </>
    )
}
