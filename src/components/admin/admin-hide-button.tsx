'use client'

import { ConfirmButton } from '@/components/common/confirm-button'
import type { ActionSize } from '@/components/common/action-button-class'
import { useActionRun } from '@/components/matches/use-action-run'
import { adminHideContentAction } from '@/lib/actions/reports'
import type { ReportKind } from '@/lib/community/report'
import { REPORT_KIND_LABEL } from '@/lib/community/report'

/** 관리자의 [숨기기] — 신고가 없어도 글·댓글을 바로 숨긴다. 「신고 관리」의 「숨김」 탭에 남아 되돌릴 수 있다 */
export function AdminHideButton({ kind, targetId, size = 'sm', after }: { kind: ReportKind; targetId: string; size?: ActionSize; after?: string }) {
    const run = useActionRun()
    const what = REPORT_KIND_LABEL[kind]
    return (
        <ConfirmButton
            size={size} variant="ghost" tone="destructive" ariaLabel={`${what} 숨기기`}
            title={`이 ${what}을 숨길까요?`} description="쓴 사람 말고는 볼 수 없게 됩니다. 「신고 관리」의 「숨김」에서 되돌릴 수 있습니다." confirmLabel="숨기기"
            onConfirm={() => run(() => adminHideContentAction(kind, targetId), after)}
        >
            숨기기
        </ConfirmButton>
    )
}
