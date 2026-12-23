import { Link } from '@/components/common/app-link'

import { ReportActions } from '@/components/admin/report-actions'
import { CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { REPORT_KIND_LABEL, REPORT_REASON_LABEL, type Report } from '@/lib/community/report'
import { TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { editStamp } from '@/lib/games/history'
import { cn } from '@/lib/utils'

/**
 * 신고 한 건(관리자) — 종류 · 사유 · 신고한 사람 · 시각 / **신고한 순간의 글자**(스냅샷: 제목 + 본문, 쓴 사람) / 신고 내용 / 처리 버튼.
 * 운영자는 이 스냅샷으로 판단한다 — 쪽지는 원문을 열 길이 없다. 글·댓글은 [글 열기]로 지금 모습을 본다(스냅샷은 글자뿐이라 사진은 「사진 N장」으로만 남는다, 0142)(숨긴 뒤에는 없는 글로 보인다).
 */
export function ReportRow({ report }: { report: Report }) {
    const s = report.snapshot
    const author = [s.authorNickname, s.authorName].filter(Boolean).join(' · ') || '알 수 없음'
    return (
        <li className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn(chipClass(), CHIP_NEUTRAL)}>{REPORT_KIND_LABEL[report.kind] ?? report.kind}</span>
                <span className={TYPO.body2Strong}>{REPORT_REASON_LABEL[report.reason] ?? report.reason}</span>
                <span className={TYPO.caption}>신고 {report.reporterName ?? '탈퇴한 회원'}</span>
                <time dateTime={report.createdAt} className={cn(TYPO.caption, 'tabular-nums')}>{editStamp(report.createdAt)}</time>
            </div>
            <div className="space-y-1 rounded-md bg-muted/40 p-3">
                <p className={TYPO.caption}>쓴 사람 {author}</p>
                {s.title && <p className={cn(TYPO.body2Strong, 'break-keep wrap-anywhere')}>{s.title}</p>}
                {s.body && <p className={cn(TYPO.body2, 'relative max-h-48 overflow-y-auto whitespace-pre-line break-keep wrap-anywhere')}>{s.body}</p>}
                {s.imageCount != null && s.imageCount > 0 && <p className={TYPO.caption}>사진 {s.imageCount}장 — 사진은 글을 열어 봅니다</p>}
            </div>
            {report.note && <p className={cn(TYPO.body2, 'break-keep wrap-anywhere')}><span className="text-muted-foreground">신고 내용 </span>{report.note}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <ReportActions reportId={report.id} status={report.status} />
                {s.postId && <Link href={`/community/${s.postId}`} className={cn(TYPO.body2, TEXT_LINK)}>글 열기</Link>}
            </div>
        </li>
    )
}
