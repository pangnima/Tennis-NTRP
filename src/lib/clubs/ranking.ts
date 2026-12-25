/**
 * 클럽 랭킹(0159, 오너 결정 12-25)의 순수 규칙 — 클럽 화면의 「랭킹」 탭이 읽는다. DB `get_club_rankings`의 거울.
 *
 * **클럽 회원끼리의 순위**다. 거르는 축은 둘(주소가 상태):
 *   · 종목 — 전체 · 단식 · 복식(전체 랭킹과 같다)
 *   · 기간 — **전체**: 전체 랭킹과 같은 규칙(티어 · 점수 순, 5게임 이상) / **이번 달**: 그달에 친 게임의 승 → 승률 → 게임 수 순(1게임 이상)
 * 세는 게임은 그 회원이 친 **모든 게임**이다(클럽 매칭만이 아니다 — 화면마다 전적이 달라지지 않게).
 * 통계를 비공개로 둔 회원은 오르지 않는다. 저장하는 것은 없다 — 볼 때마다 센다.
 */
import { todayIsoKst } from '@/lib/format'
import { RANKING_MIN_GAMES } from '@/lib/games/milestones'

import { clubHref } from './club'

export const CLUB_RANKING_KINDS = [
    { key: 'all', label: '종목 전체' },
    { key: 'singles', label: '단식' },
    { key: 'doubles', label: '복식' },
] as const
export type ClubRankingKind = (typeof CLUB_RANKING_KINDS)[number]['key']

export const CLUB_RANKING_PERIODS = [
    { key: 'all', label: '기간 전체' },
    { key: 'month', label: '이번 달' },
] as const
export type ClubRankingPeriod = (typeof CLUB_RANKING_PERIODS)[number]['key']

type Raw = string | string[] | undefined | null

export function parseClubRankingKind(raw: Raw): ClubRankingKind {
    return CLUB_RANKING_KINDS.find((k) => k.key === raw)?.key ?? 'all'
}

export function parseClubRankingPeriod(raw: Raw): ClubRankingPeriod {
    return CLUB_RANKING_PERIODS.find((p) => p.key === raw)?.key ?? 'all'
}

/** 순위에 오르는 최소 게임 수 — 전체는 전체 랭킹과 같고(5), 이번 달은 한 게임이면 오른다 */
export function clubRankingMinGames(period: ClubRankingPeriod): number {
    return period === 'month' ? 1 : RANKING_MIN_GAMES
}

/** 세기 시작하는 날 — 이번 달이면 그달 1일(한국 시각), 전체면 null(처음부터) */
export function clubRankingSince(period: ClubRankingPeriod, now: Date = new Date()): string | null {
    return period === 'month' ? `${todayIsoKst(now).slice(0, 7)}-01` : null
}

/** 랭킹 탭의 주소 — 기본값(종목 전체 · 기간 전체)은 싣지 않는다 */
export function clubRankingHref(clubId: string, kind: ClubRankingKind = 'all', period: ClubRankingPeriod = 'all'): string {
    const base = clubHref(clubId, 'ranking')
    return `${base}${kind === 'all' ? '' : `&kind=${kind}`}${period === 'all' ? '' : `&period=${period}`}`
}

/** 목록 위의 한 줄 — 지금 무엇의 순위인지 말한다 */
export function clubRankingNote(period: ClubRankingPeriod): string {
    return period === 'month'
        ? '이번 달에 친 게임의 순위입니다. 승이 많은 순 · 같으면 승률 · 게임 수 순으로 섭니다'
        : `${RANKING_MIN_GAMES}게임 이상 친 클럽 회원의 티어 순위입니다. 통계를 비공개로 둔 회원은 오르지 않습니다`
}

/** 기간마다의 빈 자리 */
export const CLUB_RANKING_EMPTY: Record<ClubRankingPeriod, { title: string; description: string }> = {
    all: { title: '아직 순위에 오른 클럽 회원이 없습니다', description: `${RANKING_MIN_GAMES}게임을 채우면 순위에 오릅니다` },
    month: { title: '이번 달에 친 게임이 아직 없습니다', description: '스코어를 기록하면 바로 순위에 오릅니다' },
}
