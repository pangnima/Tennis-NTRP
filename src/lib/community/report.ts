/**
 * 신고(0128) — 글 · 댓글 · 쪽지를 운영자에게 알린다. DB `report_content`·`admin_report_list`의 거울.
 * 신고한 순간의 글자가 스냅샷으로 남고, 운영자는 그 스냅샷으로 판단한다(운영자가 남의 쪽지함을 읽는 길은 없다).
 */
export const REPORT_KINDS = ['post', 'post_comment', 'message'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]
export const REPORT_KIND_LABEL: Record<ReportKind, string> = { post: '글', post_comment: '댓글', message: '쪽지' }

export const REPORT_REASONS = ['spam', 'abuse', 'sexual', 'privacy', 'etc'] as const
export type ReportReason = (typeof REPORT_REASONS)[number]
export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
    spam: '광고·도배',
    abuse: '욕설·비방',
    sexual: '음란·불쾌한 내용',
    privacy: '개인정보 노출',
    etc: '그 밖의 이유',
}
export const REPORT_NOTE_MAX = 300

export const REPORT_STATUSES = ['open', 'hidden', 'dismissed'] as const
export type ReportStatus = (typeof REPORT_STATUSES)[number]
export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = { open: '새 신고', hidden: '숨김', dismissed: '문제없음' }

export type ReportAction = 'hide' | 'dismiss' | 'restore'

/** 신고한 순간의 글자 — 종류마다 있는 키가 다르다(전부 선택) */
export type ReportSnapshot = { title?: string; body?: string; category?: string; postId?: string; imageCount?: number; authorName?: string; authorNickname?: string }

export type Report = {
    id: string
    kind: ReportKind
    targetId: string
    reason: ReportReason
    note: string | null
    snapshot: ReportSnapshot
    status: ReportStatus
    createdAt: string
    resolvedAt: string | null
    reporterName: string | null
    authorId: string | null
}

export function parseReportStatus(raw: string | undefined | null): ReportStatus {
    return REPORT_STATUSES.find((s) => s === raw) ?? 'open'
}

/** 틀리면 이유, 맞으면 null */
export function validateReport(reason: string, note: string): string | null {
    if (!REPORT_REASONS.some((r) => r === reason)) return '신고 사유를 골라 주세요.'
    if (note.trim().length > REPORT_NOTE_MAX) return `신고 내용은 ${REPORT_NOTE_MAX}자까지 적을 수 있습니다.`
    return null
}

/** 상태마다 운영자가 할 수 있는 일 — 새 신고: 숨기기·문제없음 / 숨김: 되돌리기 / 문제없음: 숨기기 */
export function reportActions(status: ReportStatus): ReportAction[] {
    if (status === 'open') return ['hide', 'dismiss']
    return status === 'hidden' ? ['restore'] : ['hide']
}
