import { describe, expect, it } from 'vitest'

import { splitHomeMatches } from './home'

/** KST 시각 → Date */
const kst = (day: string, time: string) => new Date(`${day}T${time}:00+09:00`)

type M = { id: string; playedAt: string; playedTime?: string; durationMinutes: number; confirmedAt?: string }

const match = (id: string, playedTime: string, extra: Partial<M> = {}): M => ({
    id, playedAt: '2026-12-15', playedTime, durationMinutes: 120, ...extra,
})

describe('splitHomeMatches — 홈의 진행 중 / 다가오는 매칭', () => {
    it('지금 치는 매칭은 따로 서고 예정 목록에는 없다(중복 없음)', () => {
        const list = [match('live', '14:00'), match('later', '19:00')]
        const { live, upcoming } = splitHomeMatches(list, kst('2026-12-15', '15:00'))
        expect(live?.id).toBe('live')
        expect(upcoming.map((m) => m.id)).toEqual(['later'])
    })

    it('진행 중인 매칭이 없으면 live는 null이고 예정은 그대로', () => {
        const list = [match('later', '19:00'), match('tomorrow', '10:00', { playedAt: '2026-12-16' })]
        const { live, upcoming } = splitHomeMatches(list, kst('2026-12-15', '15:00'))
        expect(live).toBeNull()
        expect(upcoming.map((m) => m.id)).toEqual(['later', 'tomorrow'])
    })

    it('끝난 매칭은 예정에 없다(기준은 종료 시각)', () => {
        const list = [match('done', '09:00'), match('later', '19:00')]
        const { live, upcoming } = splitHomeMatches(list, kst('2026-12-15', '15:00'))
        expect(live).toBeNull()
        expect(upcoming.map((m) => m.id)).toEqual(['later'])
    })

    it('확정된 매칭은 진행 중도 예정도 아니다', () => {
        const list = [match('fixed', '14:00', { confirmedAt: '2026-12-15T06:00:00Z' })]
        const { live, upcoming } = splitHomeMatches(list, kst('2026-12-15', '15:00'))
        expect(live).toBeNull()
        expect(upcoming).toEqual([])
    })

    it('곧 시작할 매칭(시작 30분 전)도 진행 중으로 세운다 — 기록 시트와 같은 판정', () => {
        const list = [match('soon', '15:20')]
        const { live, upcoming } = splitHomeMatches(list, kst('2026-12-15', '15:00'))
        expect(live?.id).toBe('soon')
        expect(upcoming).toEqual([])
    })
})
