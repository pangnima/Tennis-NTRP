import { chipClass } from '@/components/common/chip-class'
import { Link } from '@/components/common/app-link'
import { Lock } from 'lucide-react'

import { ROW_BOX, ROW_COMPACT, ROW_GRID, ROW_PAD, ROW_ROOMY } from '@/components/common/data-list'
import { MemberLabelText } from '@/components/common/member-label-text'
import { MatchStatusChips } from '@/components/matches/match-status-chips'
import { PrivateMatchLink } from '@/components/matches/private-match-link'
import { getMatchTypeBadgeClass, MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { SURFACE_LABELS } from '@/lib/design/surface'
import { TYPO } from '@/lib/design/tokens'
import { formatDayWithWeekday } from '@/lib/format'
import { formatCourt } from '@/lib/matches/court'
import { formatHeadcount, formatPerPerson } from '@/lib/matches/fee'
import type { MatchFit } from '@/lib/matches/fit'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchHours } from '@/lib/matches/when'
import type { MatchListItem } from '@/lib/queries/matches'
import { cn } from '@/lib/utils'

/**
 * 표 모드의 열 — 열 제목 줄과 행이 같이 읽는다. 전부 고정 폭 또는 fr(행마다 독립 grid라 auto는 어긋난다).
 * **제목이 남는 폭을 전부** 갖는다. 표의 행은 한 줄이라(12-15 — 56px) 남는 폭보다 길면 말줄임된다. 경기장·호스트·1인당·참가는 좁은 고정 폭(넘치면 말줄임).
 * **경기장 열은 최대 12rem**(12-16) — 예전 최대 8rem에서는 1280px에서 「서남물재생센터 테니스장 3번 코트」가 「서남물재생센터 테니…」로 잘렸다.
 * **최소 합은 표가 시작되는 자리(896px) 안**이다: 열 최소 46.25rem(740px) + 칸 사이 7 × 16px + 좌우 여백 2 × 20px = 892px.
 * 12-16 오전·오후의 최소값(제목 13·11rem, 경기장 8rem)은 합이 956·940px이라, 1024px 화면(자리 912px)에서 마지막 「참가」 칸이
 * 상자 밖으로 밀려 잘렸다 — 좌우 여백을 빼고 센 탓이다. 이 계산은 `table-cols.test.ts`가 지킨다. 1280px에서는 최소값이 묶이지 않는다.
 */
export const MATCH_COLS = '@4xl:grid-cols-[3.25rem_5.5rem_6rem_minmax(9rem,1fr)_minmax(7rem,12rem)_minmax(6rem,8rem)_5.5rem_4rem]'
export const MATCH_HEAD = { cols: MATCH_COLS, labels: ['종목', '날짜', '시간', '제목', '경기장', '호스트', '1인당', '참가'] } as const

/**
 * 모바일 2줄 목록(12-16, `DataList compact`) — 커뮤니티 글 목록과 같은 규격(`ROW_COMPACT` — 위아래 10px · 좌우 12px · 줄 사이 구분선)이라
 * 한 화면에 서는 매칭이 두 배 가까이 는다(390px 실측 118 → 72px).
 *   1줄 = [종목] 날짜 시간 · 경기장(남는 폭, 말줄임) — 표면은 표에서만
 *   2줄 = 제목(말줄임) + 상태 칩 … 「2/4명 · 1인당 5,000원」
 * 인원과 금액은 2줄 오른쪽에 모은다(390px 실측: 1줄에 인원을 두면 경기장이 34px — 「E2…」 — 로 줄어 값이 사라졌다.
 * 남는 폭은 경기장(77px)과 제목(약 130px)이 나눠 갖는다).
 * **호스트는 좁은 화면에서 그리지 않는다** — 날짜·경기장·제목·상태·인원·금액이 고르는 데 먼저이고, 호스트는 표(896px 이상)와 상세가 말한다.
 */
/** 모바일 한 줄 — 표 모드에서는 `@4xl:contents`로 사라져 칸들이 제 열 자리에 선다 */
const LINE = '@max-4xl:flex @max-4xl:min-w-0 @max-4xl:items-center @max-4xl:gap-x-2'
/** 표에서의 열 자리 — 모바일 2줄의 순서와 상관없이 표의 열을 지킨다(`@4xl:contents` 뒤에도 자리가 흔들리지 않게) */
const COL = {
    type: '@4xl:col-start-1', date: '@4xl:col-start-2', time: '@4xl:col-start-3', title: '@4xl:col-start-4',
    court: '@4xl:col-start-5', host: '@4xl:col-start-6', fee: '@4xl:col-start-7', join: '@4xl:col-start-8',
} as const
/**
 * 칸마다 **행도 못 박는다**(`@4xl:row-start-1`) — 열만 정하면 브라우저의 auto-placement가 앞 칸들이 놓인 뒤의
 * 커서로 판단해 제목·호스트·1인당을 **둘째 행**으로 밀어 버린다(12-16 실측: 행 65px, 제목이 아래 줄). 표는 한 줄이다.
 */
const ROW1 = '@4xl:row-start-1'
/** 날짜·시간 — 모바일에서는 16px 굵게(그 줄의 제목), 표에서는 다른 칸과 같은 14px */
const WHEN = cn(TYPO.bodyStrong, 'shrink-0 tabular-nums @4xl:text-body2 @4xl:font-medium')
/** 모바일에서만 붙는 이름표(「참가」·「1인당」) — 표 모드에서는 열 제목이 그 일을 한다 */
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
    /** 나에게 맞는 정도(12-23) — 신호가 둘 이상 맞으면 제목 뒤 칩이 까닭을 말한다. 열을 더하지 않는다 */
    fit?: MatchFit
    /** 좁은 자리의 줄을 넉넉하게(`ROW_ROOMY`) — 줄이 많아야 셋인 홈에서만 */
    roomy?: boolean
}

/**
 * 매칭 한 건 — `DataList` 안에서 그린다. 순서는 **종목 │ 날짜 │ 시간 │ 제목 │ 경기장 │ 호스트 │ 1인당 │ 참가**.
 *   · 표 모드: 글자는 14px 하나. 주 정보(날짜·시간·제목)만 굵다. 제목 앞 자물쇠 = 비공개
 *   · 모바일: 두 줄(위 `ROW_COMPACT` 설명)
 * 줄 전체가 누름 영역이되 **링크는 제목 하나**다 — 제목 링크의 `::after`가 줄을 덮는다(커뮤니티 글 목록과 같은 방식).
 * 그래서 줄은 `role="row"`인 그릇이고 제목 칸이 링크를 든다(12-16 접근성 — 링크에 `role="row"`를 얹어 링크의 뜻을 잃지 않는다).
 * 내가 만든 매칭은 제목 뒤에 「호스트」 칩(줄 배경·이름 색은 칠하지 않는다 — 12-10). 「1인당」 = 코트비 ÷ 정원(안 적었으면 「미정」, 0원은 「무료」 — 총액은 매칭룸 머리에). 참가 칸은 「2/4명」(참가/정원, 0104) — 비공개 매칭에 참가하지 않았으면 인원을 셀 수 없어 「-/4명」.
 * 비밀번호를 넣을 수 있는 비공개 줄(참가 전·확정 전·마감 아님)은 누르면 비밀번호 팝업이 열린다(`PrivateMatchLink` — 링크에 팝업이 붙는다).
 * `preview`면 링크 없이 같은 모양만 그린다 — 예시 조각이 없는 매칭 주소로 보내지 않게.
 */
export function MatchCard({ match, showJoined = true, preview = false, fit, roomy = false }: Props) {
    const court = formatCourt(match.courtName, match.courtNo)
    const surface = match.surface ? SURFACE_LABELS[match.surface] : null
    const place = [court, surface].filter(Boolean).join(' · ') || '장소 미정'
    const title = displayMatchTitle(match)
    const rowClass = cn(
        'relative flex flex-col transition-colors', !preview && 'hover:bg-muted/50',
        ROW_GRID, ROW_PAD, ROW_BOX, roomy ? ROW_ROOMY : ROW_COMPACT, MATCH_COLS,
    )
    /** 제목 글자 — 자리가 모자라면 여기서 말줄임된다 */
    const titleText = (
        <>
            {!match.isListed && <><Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">비공개</span></>}
            {/* 제목은 한 줄 — 표(행 56px)도 모바일 2줄 목록도 자리가 모자라면 말줄임한다(12-15·12-16). 전체 제목은 상세의 머리가 말한다 */}
            <span className="min-w-0 truncate break-keep wrap-anywhere" title={title}>{title}</span>
        </>
    )
    /** 줄을 덮는 누름 영역 — 링크가 줄 어디를 눌러도 열린다(링크 안에 버튼을 넣을 수 없다) */
    const linkClass = cn(TYPO.body2Strong, 'flex min-w-0 items-center gap-1.5', "after:absolute after:inset-0 after:content-['']")
    const passwordEntry = !match.isListed && !match.joined && !match.confirmedAt && !match.closedAt
    const titleAnchor = preview
        ? <span className={cn(TYPO.body2Strong, 'flex min-w-0 items-center gap-1.5')}>{titleText}</span>
        : passwordEntry
            ? <PrivateMatchLink matchId={match.id} hostId={match.hostActive ? match.hostId : undefined} hostName={match.hostName} title={title} className={linkClass}>{titleText}</PrivateMatchLink>
            : <Link href={`/matches/${match.id}`} className={linkClass}>{titleText}</Link>

    return (
        <div role={preview ? undefined : 'row'} className={rowClass}>
            <div role={preview ? undefined : 'presentation'} className={cn(LINE, '@4xl:contents')}>
                <span role={preview ? undefined : 'cell'} className={cn(chipClass(), 'justify-self-start', COL.type, ROW1, getMatchTypeBadgeClass(match.matchType))}>{MATCH_TYPE_LABELS[match.matchType]}</span>
                <span role={preview ? undefined : 'cell'} className={cn(WHEN, COL.date, ROW1)}>{formatDayWithWeekday(match.playedAt)}</span>
                <span role={preview ? undefined : 'cell'} className={cn(WHEN, COL.time, ROW1)}>{formatMatchHours(match.playedTime, match.durationMinutes) || '시간 미정'}</span>
                {/* 좁은 화면은 **코트 이름만** — 표면(하드·클레이)까지 붙이면 한 줄에 남는 폭(약 50px)이 두 글자로 줄어든다 */}
                <span role={preview ? undefined : 'cell'} className={cn(TYPO.body2, 'min-w-0 flex-1 truncate', COL.court, ROW1)} title={place}>
                    <span className="@4xl:hidden">{court || '장소 미정'}</span>
                    <span className="hidden @4xl:inline">{place}</span>
                </span>
            </div>
            {/* 표에서는 **한 줄**(12-15 — 행 높이 56px을 지킨다): 칩은 줄지 않고 제목이 말줄임. 제목 칸은 최소 9rem을 지켜
                한 글자 폭으로 서지 않는다(12-11의 23px). */}
            <div role={preview ? undefined : 'presentation'} className={cn(LINE, '@4xl:contents')}>
                <div role={preview ? undefined : 'cell'} className={cn('flex min-w-0 items-center gap-x-2 @max-4xl:flex-1', COL.title, ROW1)}>
                    {titleAnchor}
                    <MatchStatusChips match={match} showJoined={showJoined} fit={fit} />
                </div>
                {/* 호스트 — 표에서만(좁은 화면은 그리지 않는다) */}
                <span role={preview ? undefined : 'cell'} className={cn(TYPO.body2, 'hidden min-w-0 max-w-full items-center @4xl:flex', COL.host, ROW1)} title={match.hostName}>
                    <MemberLabelText label={match.hostName} />
                </span>
                {/* 좁은 화면의 2줄 오른쪽 — 「4/4명 · 1인당 5,000원」 한 덩어리(표에서는 7·8열). 「참가」 이름표는 자리가 없어 읽기 전용으로만
                    붙인다(툴팁에 뜻을 싣지 않는다 — 표에서는 열 제목이 말한다) */}
                <span role={preview ? undefined : 'cell'} className={cn(TYPO.body2, 'shrink-0 tabular-nums', COL.join, ROW1)}>
                    <span className="sr-only @4xl:hidden">참가 </span>{formatHeadcount(match.memberCount, match.capacity)}
                </span>
                <span role={preview ? undefined : 'cell'} className={cn(TYPO.body2, 'shrink-0 tabular-nums', COL.fee, ROW1)}>
                    <span className="hidden text-muted-foreground @max-4xl:mr-1 @max-4xl:inline">·</span>
                    <span className={CARD_LABEL}>1인당 </span>{formatPerPerson(match)}
                </span>
            </div>
        </div>
    )
}
