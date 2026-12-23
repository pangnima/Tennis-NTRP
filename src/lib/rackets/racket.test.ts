import { describe, expect, it } from 'vitest'

import { emptyRacketForm, retargetForType, stringSummary, validateRacket, validateStrungDate } from '@/lib/rackets/racket'

const TODAY = '2026-12-24'
const form = (patch = {}) => ({ ...emptyRacketForm(TODAY), name: '퓨어 에어로 98', ...patch })

describe('라켓 입력', () => {
    it('기본값은 폴리 40게임 · 90일, 교체한 날은 오늘', () => {
        expect(emptyRacketForm(TODAY)).toMatchObject({ stringType: 'poly', targetGames: '40', targetDays: '90', lastStrungAt: TODAY })
        expect(validateRacket(form(), TODAY)).toBeNull()
    })

    it('이름 1~40자', () => {
        expect(validateRacket(form({ name: '  ' }), TODAY)).not.toBeNull()
        expect(validateRacket(form({ name: 'a'.repeat(41) }), TODAY)).not.toBeNull()
    })

    it('교체 기준의 범위 — 게임 5~300 · 날 14~365, 빈 칸 · 소수는 거절', () => {
        for (const targetGames of ['4', '301', '', '12.5', 'abc']) expect(validateRacket(form({ targetGames }), TODAY)).not.toBeNull()
        for (const targetDays of ['13', '366', '']) expect(validateRacket(form({ targetDays }), TODAY)).not.toBeNull()
        expect(validateRacket(form({ targetGames: '5', targetDays: '365' }), TODAY)).toBeNull()
    })

    it('교체한 날은 오늘까지', () => {
        expect(validateStrungDate('2026-12-25', TODAY)).not.toBeNull()
        expect(validateStrungDate('', TODAY)).not.toBeNull()
        expect(validateStrungDate(TODAY, TODAY)).toBeNull()
    })
})

describe('줄 종류를 바꾸면', () => {
    it('손대지 않은 기준은 새 종류의 권장값으로', () => {
        expect(retargetForType(form(), 'gut')).toMatchObject({ stringType: 'gut', targetGames: '80', targetDays: '180' })
    })

    it('본인이 고친 값은 덮어쓰지 않는다', () => {
        expect(retargetForType(form({ targetGames: '35' }), 'multi')).toMatchObject({ targetGames: '35', targetDays: '150' })
    })
})

describe('줄 정보 한 줄', () => {
    it('없는 것은 건너뛴다', () => {
        expect(stringSummary({ stringName: '알루파워', tension: '50/48' }, '폴리')).toBe('폴리 · 알루파워 · 50/48')
        expect(stringSummary({ stringName: null, tension: null }, '폴리')).toBe('폴리')
    })
})
