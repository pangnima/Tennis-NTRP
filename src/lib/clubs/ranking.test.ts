import { describe, expect, it } from 'vitest'

import { RANKING_MIN_GAMES } from '@/lib/games/milestones'

import {
    CLUB_RANKING_EMPTY, CLUB_RANKING_KINDS, CLUB_RANKING_PERIODS,
    clubRankingHref, clubRankingMinGames, clubRankingNote, clubRankingSince, parseClubRankingKind, parseClubRankingPeriod,
} from './ranking'

describe('클럽 랭킹(0159) — 종목 · 기간 두 축', () => {
    it('모르는 값은 기본(종목 전체 · 기간 전체)으로 떨어진다', () => {
        expect(parseClubRankingKind('singles')).toBe('singles')
        expect(parseClubRankingKind('doubles')).toBe('doubles')
        expect(parseClubRankingKind('mixed')).toBe('all')
        expect(parseClubRankingKind(undefined)).toBe('all')
        expect(parseClubRankingKind(['singles', 'doubles'])).toBe('all')
        expect(parseClubRankingPeriod('month')).toBe('month')
        expect(parseClubRankingPeriod('week')).toBe('all')
        expect(parseClubRankingPeriod(null)).toBe('all')
    })

    it('토글의 첫 칸이 축의 이름을 말한다(「종목 전체」 · 「기간 전체」)', () => {
        expect(CLUB_RANKING_KINDS[0]).toEqual({ key: 'all', label: '종목 전체' })
        expect(CLUB_RANKING_PERIODS[0]).toEqual({ key: 'all', label: '기간 전체' })
    })

    it('전체는 전체 랭킹과 같은 최소 게임 수, 이번 달은 한 게임이면 오른다', () => {
        expect(clubRankingMinGames('all')).toBe(RANKING_MIN_GAMES)
        expect(clubRankingMinGames('month')).toBe(1)
    })

    it('이번 달의 시작은 한국 시각의 1일이다 — UTC로는 아직 전달인 시각에도', () => {
        expect(clubRankingSince('all', new Date('2026-12-25T03:00:00Z'))).toBeNull()
        expect(clubRankingSince('month', new Date('2026-12-25T03:00:00Z'))).toBe('2026-12-01')
        // 11월 30일 15:30 UTC = 12월 1일 00:30 KST
        expect(clubRankingSince('month', new Date('2026-11-30T15:30:00Z'))).toBe('2026-12-01')
        // 12월 31일 15:00 UTC = 다음 해 1월 1일 00:00 KST
        expect(clubRankingSince('month', new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01')
    })

    it('주소는 기본값을 싣지 않는다', () => {
        expect(clubRankingHref('abc')).toBe('/clubs/abc?tab=ranking')
        expect(clubRankingHref('abc', 'singles')).toBe('/clubs/abc?tab=ranking&kind=singles')
        expect(clubRankingHref('abc', 'all', 'month')).toBe('/clubs/abc?tab=ranking&period=month')
        expect(clubRankingHref('abc', 'doubles', 'month')).toBe('/clubs/abc?tab=ranking&kind=doubles&period=month')
    })

    it('한 줄 안내와 빈 자리가 기간마다 다르다', () => {
        expect(clubRankingNote('all')).toContain(`${RANKING_MIN_GAMES}게임`)
        expect(clubRankingNote('month')).toContain('이번 달')
        expect(CLUB_RANKING_EMPTY.all.title).not.toBe(CLUB_RANKING_EMPTY.month.title)
    })
})
