'use server'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { validateReport, type ReportAction, type ReportKind } from '@/lib/community/report'

/** 신고 — 같은 것을 다시 신고해도 한 건이다 */
export async function reportContentAction(kind: ReportKind, targetId: string, reason: string, note: string): Promise<ActionResult> {
    const invalid = validateReport(reason, note)
    if (invalid) return { error: invalid }
    return callRpc(
        (s) => s.rpc('report_content', { p_kind: kind, p_target_id: targetId, p_reason: reason, p_note: note.trim() || null }),
        '신고하지 못했습니다.',
    )
}

/** 관리자 — 신고 처리: 숨기기 · 문제없음 · 되돌리기 */
export async function resolveReportAction(reportId: string, action: ReportAction): Promise<ActionResult> {
    return callRpc((s) => s.rpc('resolve_report', { p_report_id: reportId, p_action: action }), '처리하지 못했습니다.')
}

/** 관리자 — 신고가 없어도 글·댓글을 바로 숨긴다(「숨김」 목록에 남아 되돌릴 수 있다) */
export async function adminHideContentAction(kind: ReportKind, targetId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('admin_hide_content', { p_kind: kind, p_target_id: targetId }), '숨기지 못했습니다.')
}
