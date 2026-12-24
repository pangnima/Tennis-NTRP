import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'

import { PageHeader } from '@/components/common/page-header'
import { getMatchTypeBadgeClass, MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { TYPO } from '@/lib/design/tokens'
import { formatCourt } from '@/lib/matches/court'
import { formatFeeLine } from '@/lib/matches/fee'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchWhen, MATCH_STATUS_LABEL, matchStatus, showsClosedChip } from '@/lib/matches/when'
import { cn } from '@/lib/utils'
import type { TennisMatch } from '@/types'

type Props = {
    match: TennisMatch
    hostName: string
    /** 참가 인원(회원 + 명단의 비회원) — 비공개 매칭에 참가하기 전에는 셀 수 없어 null */
    headcount: number | null
    /** 메모를 가린다 — 비공개 매칭에 참가하기 전 */
    hideNotes?: boolean
    eyebrow?: ReactNode
    actions?: ReactNode
}

/**
 * 매칭의 머리 한 덩어리 — 큰 제목(방 제목, 없으면 일시)·칩 / 일시·장소·호스트 / 코트비·1인당·정원 / 메모.
 * **매칭 상세와 초대 링크 화면이 같이 쓴다**(0108) — 초대받은 사람이 보는 요약이 참가자가 보는 머리와 어긋나지 않게.
 * 비용·정원은 신청 전에 알아야 하는 값이라 일시 줄 바로 아래, 비공개 매칭도 참가 전에 보인다.
 */
export function MatchHeadline({ match, hostName, headcount, hideNotes = false, eyebrow, actions }: Props) {
    const when = formatMatchWhen(match)
    const place = [formatCourt(match.courtName, match.courtNo) || '장소 미정', match.surface && SURFACE_LABELS[match.surface]].filter(Boolean).join(' · ')
    const closed = showsClosedChip(match, new Date(), headcount)

    return (
        <PageHeader
            eyebrow={eyebrow}
            // 큰 제목 = 방 제목(0101). 제목이 없는 예전 매칭은 일시가 제목이다
            title={match.title ? displayMatchTitle(match) : when}
            badge={
                <span className="flex flex-wrap items-center gap-1.5">
                    <span className={cn(chipClass(), getMatchTypeBadgeClass(match.matchType))}>{MATCH_TYPE_LABELS[match.matchType]}</span>
                    <span className={cn(chipClass(), CHIP_NEUTRAL)}>{MATCH_STATUS_LABEL[matchStatus(match)]}</span>
                    {closed && <span className={cn(chipClass(), CHIP_NEUTRAL)}>모집 마감</span>}
                    {!match.isListed && <span className={cn(chipClass(), CHIP_NEUTRAL)}><Lock className="size-3" aria-hidden />비공개</span>}
                    {match.clubOnly && <span className={cn(chipClass(), CHIP_NEUTRAL)}>클럽 회원만</span>}
                </span>
            }
            // 클럽 이름(0152)은 내가 볼 수 있는 클럽일 때만 온다 — 초대 화면(비로그인)에는 싣지 않는다
            info={[match.title && when, place, `호스트 ${hostName}`, match.clubName && `클럽 ${match.clubName}`].filter(Boolean).join(' · ')}
            note={
                <div className="space-y-2">
                    <p className={cn(TYPO.body2, 'break-keep')}>{formatFeeLine(match, headcount)}</p>
                    {match.notes && !hideNotes && (
                        <p className={cn(TYPO.body2, 'whitespace-pre-line break-keep wrap-anywhere')}>
                            <span className="mr-2 text-muted-foreground">메모</span>{match.notes}
                        </p>
                    )}
                </div>
            }
            actions={actions}
        />
    )
}
