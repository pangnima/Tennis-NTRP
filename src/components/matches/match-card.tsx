import { chipClass } from '@/components/common/chip-class'
import Link from 'next/link'
import { Lock } from 'lucide-react'

import { ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { MatchStatusChips } from '@/components/matches/match-status-chips'
import { PrivateMatchLink } from '@/components/matches/private-match-link'
import { getMatchTypeBadgeClass, MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { TYPO } from '@/lib/design/tokens'
import { formatDayWithWeekday } from '@/lib/format'
import { formatCourt } from '@/lib/matches/court'
import { formatHeadcount, formatPerPerson } from '@/lib/matches/fee'
import { displayMatchTitle } from '@/lib/matches/title'
import { hostLabel } from '@/lib/profile/mask-name'
import { formatMatchHours } from '@/lib/matches/when'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

/**
 * 표 모드의 열 — 열 제목 줄과 행이 같이 읽는다. 전부 고정 폭 또는 fr(행마다 독립 grid라 auto는 어긋난다).
 * **제목이 남는 폭을 전부** 갖고 말줄임 없이 다 보인다(40자 제한 — 길면 칸 안에서 줄바꿈). 경기장·호스트·1인당·참가는 좁은 고정 폭(넘치면 말줄임).
 * 표가 막 시작되는 폭(컨테이너 896~1100px)에서는 고정 열이 제목을 70px까지 눌렀다 — 제목은 최소 9rem, 경기장이 6rem까지 양보한다(12-11).
 * 호스트는 「닉네임(김*수)」라 6.5rem~9.5rem — 좁으면 **닉네임만** 말줄임하고 가린 이름은 늘 다 보인다(최대값이 고정이라 행마다 같은 폭이다).
 */
export const MATCH_COLS = '@4xl:grid-cols-[3.25rem_5.5rem_6.5rem_minmax(9rem,1fr)_minmax(6rem,10.5rem)_minmax(6.5rem,9.5rem)_5.5rem_4rem]'
export const MATCH_HEAD = { cols: MATCH_COLS, labels: ['종목', '날짜', '시간', '제목', '경기장', '호스트', '1인당', '참가'] } as const

/** 카드 모드 전용 장식 — 표 모드에는 걸리지 않는다(그릇인 DataList가 테두리와 구분선을 맡는다) */
const CARD_ONLY = '@max-4xl:rounded-lg @max-4xl:border @max-4xl:border-border @max-4xl:bg-card @max-4xl:p-4'
/** 날짜·시간 — 카드에서는 16px 굵게(그 카드의 제목), 표에서는 다른 칸과 같은 14px */
const WHEN = cn(TYPO.bodyStrong, 'tabular-nums @4xl:text-body2 @4xl:font-medium')
/** 카드 모드에서만 붙는 이름표(「호스트」·「참가」) — 표 모드에서는 열 제목이 그 일을 한다 */
const CARD_LABEL = 'text-muted-foreground @4xl:hidden'

type Props = {
    match: MatchListItem
    /** 「참가 중」 칩 — 내 매칭 탭에서는 전부 참가 중이라 끈다 */
    showJoined?: boolean
    /**
     * 예시 조각(`lib/guide/fixtures.ts`) — 모양은 그대로 그리되 **주소 없는 카드**로 만든다.
     * 픽스처의 id(`fixture-match-1`)는 실제 매칭이 아니라 `/matches/<id>`가 「없는 매칭」에서 끝나고,
     * `ExampleFrame`의 `inert` 밖(스타일 가이드)에서는 그 죽은 링크가 눌리기까지 한다.
     */
    preview?: boolean
}

/**
 * 매칭 한 건 — `DataList` 안에서 그린다. 순서는 **종목 │ 날짜 │ 시간 │ 제목 │ 경기장 │ 호스트 │ 1인당 │ 참가**.
 *   · 표 모드: 글자는 14px 하나. 주 정보(날짜·시간·제목)만 굵다. 제목 앞 자물쇠 = 비공개
 *   · 카드 모드: 종목·날짜·시간 / 제목 + 칩 / 경기장 / 호스트·1인당·참가
 * 내가 만든 매칭은 제목 뒤에 「호스트」 칩(줄 배경·이름 색은 칠하지 않는다 — 12-10). 「1인당」 = 코트비 ÷ 정원(안 적었으면 「미정」, 0원은 「무료」 — 총액은 매칭룸 머리에). 참가 칸은 「2/4명」(참가/정원, 0104) — 비공개 매칭에 참가하지 않았으면 인원을 셀 수 없어 「-/4명」.
 * 비밀번호를 넣을 수 있는 비공개 줄(참가 전·확정 전·마감 아님)은 누르면 비밀번호 팝업이 열린다(`PrivateMatchLink`).
 * `preview`면 링크 없이 같은 모양만 그린다 — 예시 조각이 없는 매칭 주소로 보내지 않게.
 */
export function MatchCard({ match, showJoined = true, preview = false }: Props) {
    const place = [formatCourt(match.courtName, match.courtNo), match.surface && SURFACE_LABELS[match.surface]].filter(Boolean).join(' · ') || '장소 미정'
    const title = displayMatchTitle(match)
    const className = cn(
        'flex flex-col gap-2 transition-colors', !preview && 'hover:bg-muted/50', CARD_ONLY, ROW_GRID, ROW_PAD, ROW_BOX, MATCH_COLS,
    )
    const body = (
        <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 @4xl:contents">
                <span className={cn(chipClass(), 'justify-self-start', getMatchTypeBadgeClass(match.matchType))}>{MATCH_TYPE_LABELS[match.matchType]}</span>
                <span className={WHEN}>{formatDayWithWeekday(match.playedAt)}</span>
                <span className={WHEN}>{formatMatchHours(match.playedTime, match.durationMinutes) || '시간 미정'}</span>
            </div>
            {/* 표에서도 줄바꿈을 허용한다 — nowrap이면 칩은 줄지 않고 제목만 줄어 1280px에서 제목이 한 글자 폭(23px)으로 세로로 섰다(12-11).
                짧은 제목은 칩과 한 줄, 긴 제목은 칸 폭을 다 쓰고 칩이 아랫줄로 */}
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn(TYPO.body2Strong, 'flex min-w-0 items-center gap-1.5')}>
                    {!match.isListed && <><Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">비공개</span></>}
                    {/* 방 제목은 40자 제한이라 말줄임 없이 다 보인다(길면 칸 안에서 줄바꿈 — 오너 결정 11-26). 공백 없는 제목도 칸 끝에서 꺾는다(RS-1) */}
                    <span className="min-w-0 break-keep wrap-anywhere">{title}</span>
                </span>
                <MatchStatusChips match={match} showJoined={showJoined} />
            </div>
            <span className={cn(TYPO.body2, 'min-w-0 truncate')}>{place}</span>
            <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 @4xl:contents">
                {/* 카드의 「호스트」는 열 제목 대신인 이름표(모든 줄) */}
                <span className={cn(TYPO.body2, 'flex min-w-0')}>
                    <span className={cn(CARD_LABEL, 'shrink-0 whitespace-pre font-normal')}>호스트 </span>
                    {match.hostNickname
                        ? <><span className="min-w-0 truncate">{match.hostNickname}</span><span className="shrink-0">({match.hostName})</span></>
                        : <span className="min-w-0 truncate">{match.hostName}</span>}
                </span>
                <span className={cn(TYPO.body2, 'shrink-0 tabular-nums')}><span className={CARD_LABEL}>· 1인당 </span>{formatPerPerson(match)}</span>
                <span className={cn(TYPO.body2, 'shrink-0 tabular-nums')}><span className={CARD_LABEL}>· 참가 </span>{formatHeadcount(match.memberCount, match.capacity)}</span>
            </div>
        </>
    )

    if (preview) return <div className={className}>{body}</div>
    const passwordEntry = !match.isListed && !match.joined && !match.confirmedAt && !match.closedAt
    return passwordEntry
        ? <PrivateMatchLink matchId={match.id} hostId={match.hostNickname ? match.hostId : undefined} hostName={hostLabel(match.hostNickname, match.hostName)} title={title} className={className}>{body}</PrivateMatchLink>
        : <Link href={`/matches/${match.id}`} className={className}>{body}</Link>
}
