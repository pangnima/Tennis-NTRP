/**
 * 초대 링크의 **공유 미리보기**(OG, 12-18) — 카톡·메신저가 링크를 풀 때 읽는 제목·설명과 `opengraph-image`의 줄.
 *
 * 카톡으로 초대 링크를 받은 사람이 처음 보는 것은 화면이 아니라 **미리보기 카드**인데, 예전에는 매칭 정보 없이
 * 서비스 기본 카드(`src/app/opengraph-image.tsx`)만 떴다. 여기서 매칭을 **한눈에** 읽히는 글자로 바꾼다.
 *
 * ⚠ 로그인하지 않은 사람의 메신저에 남는 글자다 — **비밀번호·회원 실명·연락처·비공개 참가자 목록은 절대 넣지 않는다**.
 * 넣는 것은 방 제목 · 일시 · 코트 · 종목 · 인원/정원뿐이다(초대 화면이 이미 보여 주는 값 — 개인정보처리방침 2조).
 * 순수 함수만 둔다(이미지 그리기는 `src/app/(main)/invite/[token]/opengraph-image.tsx`).
 */
import type { Metadata } from 'next'

import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { formatDayLongWithWeekday } from '@/lib/format'
import { formatCourt } from '@/lib/matches/court'
import { isMatchFull } from '@/lib/matches/fee'
import { displayMatchTitle } from '@/lib/matches/title'
import { formatMatchHours } from '@/lib/matches/when'
import type { InviteView } from '@/lib/matches/invite'
import type { TennisMatch } from '@/types'

/** 모집 상태 — 화면의 말 그대로 셋(`MatchHeadline`의 칩과 같은 어휘). 정원이 찬 것도 「모집 마감」이다 */
export type InviteShareState = 'recruiting' | 'closed' | 'confirmed'

export const INVITE_SHARE_STATE_LABEL: Record<InviteShareState, string> = {
    recruiting: '모집 중',
    closed: '모집 마감',
    confirmed: '확정됨',
}

/** 배지의 톤 — 모집 중만 노랑(초대가 목적인 카드다). 나머지는 회색 타일 */
export const INVITE_SHARE_STATE_TONE: Record<InviteShareState, 'spot' | 'neutral'> = {
    recruiting: 'spot',
    closed: 'neutral',
    confirmed: 'neutral',
}

export function inviteShareState(view: Pick<InviteView, 'match' | 'roster'>): InviteShareState {
    const { match, roster } = view
    if (match.confirmedAt) return 'confirmed'
    if (match.closedAt || isMatchFull(match.capacity, roster.length)) return 'closed'
    return 'recruiting'
}

/** 방 제목(없으면 「남복 매칭」) — 이미지의 큰 줄 */
export const inviteShareHeadline = (view: Pick<InviteView, 'match'>): string => displayMatchTitle(view.match)

/** 미리보기의 제목 — 「일요일 아침 혼복 · 테니스 매칭 초대」처럼 방 제목 뒤에 무엇인지 붙인다 */
export const inviteShareTitle = (view: Pick<InviteView, 'match'>): string => `${displayMatchTitle(view.match)} · 테니스 매칭 초대`

/** '12월 20일 (토) 14:00~16:00' — 시각을 모르면 날짜만(문장의 긴 날짜 모양, `formatDeadline`과 같은 표) */
export function inviteShareWhen(m: Pick<TennisMatch, 'playedAt' | 'playedTime' | 'durationMinutes'>): string {
    const day = formatDayLongWithWeekday(m.playedAt)
    const hours = formatMatchHours(m.playedTime, m.durationMinutes)
    return hours ? `${day} ${hours}` : day
}

/**
 * 카톡 카드의 한 줄 — **일시 · 코트 · 종목 인원/정원** (`12월 20일 (토) 14:00~16:00 · 서남물재생센터 · 남복 3/4명`).
 * 모집이 닫혔거나 확정됐으면 그 말을 덧붙인다(카드에서 「아직 받나」가 가장 먼저 궁금하다).
 */
export function inviteShareDescription(view: Pick<InviteView, 'match' | 'roster'>): string {
    const { match, roster } = view
    const state = inviteShareState(view)
    const meta = `${MATCH_TYPE_LABELS[match.matchType]} ${roster.length}/${match.capacity}명`
    return [inviteShareWhen(match), formatCourt(match.courtName, match.courtNo) || '장소 미정', meta, state === 'recruiting' ? null : INVITE_SHARE_STATE_LABEL[state]].filter(Boolean).join(' · ')
}

/** 이미지의 줄 셋 — 일시(가장 큰 값) · 코트 · 종목과 인원 */
export type InviteShareLines = { when: string; place: string; meta: string }

export function inviteShareLines(view: Pick<InviteView, 'match' | 'roster'>): InviteShareLines {
    const { match, roster } = view
    return {
        when: inviteShareWhen(match),
        place: formatCourt(match.courtName, match.courtNo) || '장소 미정',
        meta: `${MATCH_TYPE_LABELS[match.matchType]} · ${roster.length}/${match.capacity}명`,
    }
}

/**
 * 긴 방 제목을 이미지 폭에 맞게 가른다(40자까지 쓸 수 있다). 글자 수가 늘면 글자를 줄이고,
 * 두 줄에 다 들어가지 않으면 마지막에 「…」 — 카톡 썸네일에서 글자가 잘리거나 겹치지 않게.
 * 폭 1200 − 좌우 여백 128 = 1072px에서 한글 글자 하나가 글자 크기만큼이라 72px → 14자, 62px → 17자, 54px → 19자.
 */
const TITLE_STEPS = [
    { max: 14, fontSize: 72, perLine: 14 },
    { max: 34, fontSize: 62, perLine: 17 },
    { max: Number.POSITIVE_INFINITY, fontSize: 54, perLine: 19 },
] as const

export function inviteTitleBlock(text: string): { lines: string[]; fontSize: number } {
    const title = text.trim()
    const step = TITLE_STEPS.find((s) => title.length <= s.max) ?? TITLE_STEPS[TITLE_STEPS.length - 1]
    const room = step.perLine * 2
    const shown = title.length > room ? `${title.slice(0, room - 1).trimEnd()}…` : title
    const lines: string[] = []
    let rest = shown
    while (rest.length > step.perLine) {
        // 낱말 경계(공백)에서 자르되, 공백이 줄 앞쪽에 있으면 그냥 그 자리에서 자른다(한 낱말만 남는 줄을 막는다)
        const space = rest.lastIndexOf(' ', step.perLine)
        const cut = space > step.perLine / 2 ? space : step.perLine
        lines.push(rest.slice(0, cut).trim())
        rest = rest.slice(cut).trim()
    }
    if (rest) lines.push(rest)
    return { lines, fontSize: step.fontSize }
}

/** 열리지 않는 링크(없는 토큰·종료 7일 뒤 닫힘)의 기본 카드 */
export const INVITE_SHARE_FALLBACK = {
    title: 'ntrp.me 초대 링크',
    description: '테니스 매칭에 초대받았습니다. 주소가 잘못됐거나 기간이 지나 닫힌 링크일 수 있습니다.',
    /** 이미지의 본문 — 큰 줄과 같은 말을 반복하지 않고, 문장마다 한 줄로 세운다(한 글자만 다음 줄로 넘어가지 않게) */
    reasonLines: ['주소가 잘못됐거나 기간이 지난 링크일 수 있습니다.', '호스트에게 링크를 다시 받아 주세요.'],
} as const

/**
 * 초대 화면의 metadata — 열리는 링크면 매칭 요약, 아니면 기본 카드.
 * `openGraph.images`는 적지 않는다 — 바로 아래 `opengraph-image.tsx`(파일 컨벤션)가 채우고, `twitter:image`는 그것을 물려받는다.
 * 검색에는 올리지 않는다(`robots`) — 링크를 가진 사람만 여는 화면이다.
 */
export function inviteShareMetadata(view: InviteView | null): Metadata {
    const robots = { index: false, follow: false }
    if (!view) {
        return {
            title: '초대 링크',
            robots,
            openGraph: { title: INVITE_SHARE_FALLBACK.title, description: INVITE_SHARE_FALLBACK.description, type: 'website', siteName: 'ntrp.me', locale: 'ko_KR' },
            twitter: { card: 'summary_large_image', title: INVITE_SHARE_FALLBACK.title, description: INVITE_SHARE_FALLBACK.description },
        }
    }
    const title = inviteShareTitle(view)
    const description = inviteShareDescription(view)
    return {
        title: `${displayMatchTitle(view.match)} · 초대`,
        robots,
        openGraph: { title, description, type: 'website', siteName: 'ntrp.me', locale: 'ko_KR' },
        twitter: { card: 'summary_large_image', title, description },
    }
}
