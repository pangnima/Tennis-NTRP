import { describe, expect, it } from 'vitest'

import { emptyRacketForm, formStringName, formTension, joinPair, retargetForType, splitPair, STRING_SEP, stringSummary, TENSION_SEP, toRacketForm, validateRacket, validateStrungDate, type Racket } from '@/lib/rackets/racket'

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

describe('메인 · 크로스 — 칸은 둘, 저장은 한 글자', () => {
    it('합치기: 둘 다 · 메인만 · 크로스만 · 둘 다 빔', () => {
        expect(joinPair('알루파워 125', 'X-One 130', STRING_SEP)).toBe('알루파워 125 / X-One 130')
        expect(joinPair(' 알루파워 125 ', '', STRING_SEP)).toBe('알루파워 125')
        expect(joinPair('', 'X-One 130', STRING_SEP)).toBe('X-One 130')
        expect(joinPair(' ', '', STRING_SEP)).toBeNull()
        expect(joinPair('54', '50', TENSION_SEP)).toBe('54/50')
        expect(joinPair('48', '', TENSION_SEP)).toBe('48')
        expect(joinPair('', '', TENSION_SEP)).toBeNull()
    })

    it('칸 안의 구분자는 지운다 — 다시 열 때 잘못 갈리지 않는다', () => {
        expect(joinPair('RPM / Blast', 'X-One', STRING_SEP)).toBe('RPM Blast / X-One')
        expect(joinPair('54/52', '50', TENSION_SEP)).toBe('54 52/50')
    })

    it('나누기: 구분자가 있으면 두 칸, 없으면(풀잡 · 예전 값) 전부 메인', () => {
        expect(splitPair('알루파워 125 / X-One 130', STRING_SEP)).toEqual({ main: '알루파워 125', cross: 'X-One 130' })
        expect(splitPair('알루파워 1.25', STRING_SEP)).toEqual({ main: '알루파워 1.25', cross: '' })
        expect(splitPair('RPM/Blast', STRING_SEP)).toEqual({ main: 'RPM/Blast', cross: '' })
        expect(splitPair('50/48', TENSION_SEP)).toEqual({ main: '50', cross: '48' })
        expect(splitPair('50 / 48', TENSION_SEP)).toEqual({ main: '50', cross: '48' })
        expect(splitPair('50', TENSION_SEP)).toEqual({ main: '50', cross: '' })
        expect(splitPair(null, TENSION_SEP)).toEqual({ main: '', cross: '' })
    })

    it('저장한 것을 다시 열면 같은 칸으로 돌아온다', () => {
        const filled = form({ stringMain: '알루파워 125', stringCross: 'X-One 130', tensionMain: '54', tensionCross: '50' })
        const racket = { id: 'r', name: filled.name, primary: true, stringType: 'hybrid', stringName: formStringName(filled), tension: formTension(filled), lastStrungAt: TODAY, targetGames: 50, targetDays: 120 } as Racket
        expect(toRacketForm(racket)).toMatchObject({ stringMain: '알루파워 125', stringCross: 'X-One 130', tensionMain: '54', tensionCross: '50' })
    })

    it('합친 길이가 DB 상한(이름 40 · 텐션 20)을 넘으면 거절', () => {
        expect(validateRacket(form({ stringMain: 'a'.repeat(20), stringCross: 'b'.repeat(17) }), TODAY)).toBeNull()
        expect(validateRacket(form({ stringMain: 'a'.repeat(20), stringCross: 'b'.repeat(18) }), TODAY)).toContain('37자')
        expect(validateRacket(form({ stringMain: 'a'.repeat(40) }), TODAY)).toBeNull()
        expect(validateRacket(form({ tensionMain: '1'.repeat(11), tensionCross: '2'.repeat(10) }), TODAY)).not.toBeNull()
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
