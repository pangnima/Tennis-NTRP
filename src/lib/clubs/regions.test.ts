import { describe, expect, it } from 'vitest'

import { lastDefinition, readRepo, sqlCode } from '@/lib/design/testing/repo-files'

import { CLUB_REGIONS, clubRegionLabel, isClubRegion, parseClubRegion } from './regions'

describe('클럽 지역', () => {
    it('시 · 도 17개 — 키도 이름도 겹치지 않는다', () => {
        expect(CLUB_REGIONS).toHaveLength(17)
        expect(new Set(CLUB_REGIONS.map((r) => r.key)).size).toBe(17)
        expect(new Set(CLUB_REGIONS.map((r) => r.label)).size).toBe(17)
    })

    it('모르는 값 · 배열은 「지역 전체」다', () => {
        expect(parseClubRegion('seoul')).toBe('seoul')
        expect(parseClubRegion('mars')).toBeNull()
        expect(parseClubRegion(['seoul', 'busan'])).toBeNull()
        expect(parseClubRegion(undefined)).toBeNull()
        expect(isClubRegion('jeju')).toBe(true)
    })

    it('이름은 키에서 만든다 — 모르는 키는 빈 글자', () => {
        expect(clubRegionLabel('gyeonggi')).toBe('경기')
        expect(clubRegionLabel('mars')).toBe('')
        expect(clubRegionLabel(null)).toBe('')
    })
})

describe('DB의 거울', () => {
    const keys = (sql: string) => [...sql.matchAll(/'([a-z]+)'/g)].map((m) => m[1]).sort()
    const mine = CLUB_REGIONS.map((r) => r.key).sort()

    it('clubs.region CHECK의 목록과 같다', () => {
        const table = sqlCode(readRepo('supabase/migrations/0151_clubs.sql')).match(/region\s+text not null check \(region in \(([\s\S]*?)\)\)/)
        expect(table, 'clubs.region CHECK').not.toBeNull()
        expect(keys(table?.[1] ?? '')).toEqual(mine)
    })

    it('assert_club_input(마지막으로 정의한 마이그레이션)의 목록과 같다', () => {
        const body = sqlCode(lastDefinition('assert_club_input').sql).match(/function public\.assert_club_input[\s\S]*?p_region not in \(([\s\S]*?)\) then/)
        expect(body, 'assert_club_input 본문').not.toBeNull()
        expect(keys(body?.[1] ?? '')).toEqual(mine)
    })
})
