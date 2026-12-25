import { Link } from '@/components/common/app-link'

import { ReportActions } from '@/components/admin/report-actions'
import { CHIP_NEUTRAL, chipClass } from '@/components/common/chip-class'
import { ClubAvatar } from '@/components/clubs/club-avatar'
import { clubMemberCountLabel } from '@/lib/clubs/club'
import { clubLogoUrl } from '@/lib/clubs/logo'
import { clubRegionLabel } from '@/lib/clubs/regions'
import { REPORT_KIND_LABEL, REPORT_REASON_LABEL, reportAuthorLine, reportOpenLink, type Report } from '@/lib/community/report'
import { TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { editStamp } from '@/lib/games/history'
import { supabaseEnv } from '@/lib/supabase/env'
import { cn } from '@/lib/utils'

/**
 * 신고 한 건(관리자) — 종류 · 사유 · 신고한 사람 · 시각 / **신고한 순간의 글자**(스냅샷: 제목 + 본문, 쓴 사람) / 신고 내용 / 처리 버튼.
 * 운영자는 이 스냅샷으로 판단한다 — 쪽지는 원문을 열 길이 없다. 글·댓글은 [글 열기]로 지금 모습을 본다(스냅샷은 글자뿐이라 사진은 「사진 N장」으로만 남는다, 0142)(숨긴 뒤에는 없는 글로 보인다).
 * **클럽**(0155)은 제목 = 이름 · 본문 = 소개 · 「클럽장 …」 + 지역과 회원 수, [클럽 열기]는 공개 클럽일 때만 열린다(숨긴 뒤 · 비공개는 없는 화면).
 * 신고한 순간에 로고가 있었으면 그 그림도 함께 선다(0159 — 그 뒤 로고를 바꿨으면 파일이 지워져 이름 첫 글자로 떨어진다).
 * **클럽 글 · 댓글**은 어느 클럽의 것인지 한 줄에 적고 링크를 두지 않는다 — 운영자는 클럽 글을 읽지 못한다(0153).
 */
export function ReportRow({ report }: { report: Report }) {
    const s = report.snapshot
    const open = reportOpenLink(report.kind, s)
    const logoUrl = report.kind === 'club' ? clubLogoUrl(s.logoPath, supabaseEnv().url) : null
    return (
        <li className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn(chipClass(), CHIP_NEUTRAL)}>{REPORT_KIND_LABEL[report.kind] ?? report.kind}</span>
                <span className={TYPO.body2Strong}>{REPORT_REASON_LABEL[report.reason] ?? report.reason}</span>
                <span className={TYPO.caption}>신고 {report.reporterName ?? '탈퇴한 회원'}</span>
                <time dateTime={report.createdAt} className={cn(TYPO.caption, 'tabular-nums')}>{editStamp(report.createdAt)}</time>
            </div>
            <div className="space-y-1 rounded-md bg-muted/40 p-3">
                <p className={cn(TYPO.caption, 'break-keep wrap-anywhere')}>{reportAuthorLine(report.kind, s)}</p>
                {s.title && <p className={cn(TYPO.body2Strong, 'break-keep wrap-anywhere')}>{s.title}</p>}
                {s.body && <p className={cn(TYPO.body2, 'relative max-h-48 overflow-y-auto whitespace-pre-line break-keep wrap-anywhere')}>{s.body}</p>}
                {s.imageCount != null && s.imageCount > 0 && <p className={TYPO.caption}>사진 {s.imageCount}장 — 사진은 글을 열어 봅니다</p>}
                {logoUrl && (
                    <p className={cn(TYPO.caption, 'flex items-center gap-2')}>
                        <ClubAvatar clubId={s.clubId ?? null} name={s.title ?? ''} logoUrl={logoUrl} size="lg" />신고한 때의 로고
                    </p>
                )}
                {report.kind === 'club' && s.region && <p className={TYPO.caption}>{clubRegionLabel(s.region)}{s.memberCount != null && ` · ${clubMemberCountLabel(s.memberCount)}`}</p>}
            </div>
            {report.note && <p className={cn(TYPO.body2, 'break-keep wrap-anywhere')}><span className="text-muted-foreground">신고 내용 </span>{report.note}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
                <ReportActions reportId={report.id} status={report.status} />
                {open && <Link href={open.href} className={cn(TYPO.body2, TEXT_LINK)}>{open.label}</Link>}
            </div>
        </li>
    )
}
