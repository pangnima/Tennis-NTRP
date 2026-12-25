/**
 * 신고(0128) — 글 · 댓글 · 쪽지 · **클럽**(0155 — 이름과 소개)을 운영자에게 알린다. DB `report_content`·`admin_report_list`의 거울.
 * 신고한 순간의 글자가 스냅샷으로 남고, 운영자는 그 스냅샷으로 판단한다(운영자가 남의 쪽지함 · 클럽 글을 읽는 길은 없다).
 */
export const REPORT_KINDS = ['post', 'post_comment', 'message', 'club'] as const
export type ReportKind = (typeof REPORT_KINDS)[number]
export const REPORT_KIND_LABEL: Record<ReportKind, string> = { post: '글', post_comment: '댓글', message: '쪽지', club: '클럽' }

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

/**
 * 신고한 순간의 글자 — 종류마다 있는 키가 다르다(전부 선택).
 * 클럽이면 제목 = 이름 · 본문 = 소개 · 쓴 사람 = 클럽장이고, 클럽 글 · 댓글이면 `clubName`이 어느 클럽의 것인지 말한다(0155).
 * `logoPath`는 신고한 순간의 클럽 로고(0159) — 공개 버킷의 경로다. 그 뒤 로고를 바꿨으면 파일이 지워져 그림은 뜨지 않는다.
 */
export type ReportSnapshot = {
    title?: string; body?: string; category?: string; postId?: string; imageCount?: number
    clubId?: string; clubName?: string; region?: string; memberCount?: number; logoPath?: string
    authorName?: string; authorNickname?: string
}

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

/**
 * 스냅샷 위의 한 줄 — 「쓴 사람 닉네임 · 이름」. 클럽은 이름 · 소개를 적는 사람이 클럽장이라 「클럽장 …」,
 * 클럽 글 · 댓글은 앞에 어느 클럽의 것인지 붙인다(운영자는 그 글을 열 수 없다 — 스냅샷이 전부다).
 */
export function reportAuthorLine(kind: ReportKind, s: ReportSnapshot): string {
    const author = [s.authorNickname, s.authorName].filter(Boolean).join(' · ') || '알 수 없음'
    if (kind === 'club') return `클럽장 ${author}`
    return s.clubName ? `클럽 「${s.clubName}」 · 쓴 사람 ${author}` : `쓴 사람 ${author}`
}

/** [열기] 링크 — 클럽은 클럽 화면, 게시판 글 · 댓글은 그 글. 클럽 글 · 쪽지는 운영자가 열 수 없어 없다 */
export function reportOpenLink(kind: ReportKind, s: ReportSnapshot): { href: string; label: string } | null {
    if (kind === 'club') return s.clubId ? { href: `/clubs/${s.clubId}`, label: '클럽 열기' } : null
    if (s.clubId || !s.postId) return null
    return { href: `/community/${s.postId}`, label: '글 열기' }
}

/** 상태마다 운영자가 할 수 있는 일 — 새 신고: 숨기기·문제없음 / 숨김: 되돌리기 / 문제없음: 숨기기 */
export function reportActions(status: ReportStatus): ReportAction[] {
    if (status === 'open') return ['hide', 'dismiss']
    return status === 'hidden' ? ['restore'] : ['hide']
}
