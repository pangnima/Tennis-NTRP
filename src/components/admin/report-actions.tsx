'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { resolveReportAction } from '@/lib/actions/reports'
import { reportActions, type ReportAction, type ReportStatus } from '@/lib/community/report'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

const LABEL: Record<ReportAction, string> = { hide: '숨기기', dismiss: '문제없음', restore: '되돌리기' }

/** 신고 한 건의 처리 버튼 — 새 신고: [숨기기][문제없음] / 숨김: [되돌리기] / 문제없음: [숨기기]. 전부 되돌릴 수 있어 묻지 않는다 */
export function ReportActions({ reportId, status }: { reportId: string; status: ReportStatus }) {
    const run = useActionRun()
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)
    return (
        <div className="flex flex-wrap items-center gap-2">
            {reportActions(status).map((action) => (
                <ActionButton
                    key={action} size="sm" variant={action === 'hide' ? 'danger' : 'outline'} disabled={isPending}
                    onClick={() => startTransition(async () => setError(await run(() => resolveReportAction(reportId, action))))}
                >
                    {LABEL[action]}
                </ActionButton>
            ))}
            {error && <p role="alert" className={cn(TYPO.caption, 'text-destructive')}>{error}</p>}
        </div>
    )
}
