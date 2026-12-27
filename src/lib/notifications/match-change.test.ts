import { describe, expect, it } from 'vitest'

import { matchChangeLines } from './match-change'
import type { NotificationPayload } from '@/types'

/** 바뀐 뒤의 공통 스냅샷 — `send_notifications`가 매칭에서 읽어 싣는 값 */
const AFTER: NotificationPayload = {
    playedAt: '2026-12-29', playedTime: '20:00', durationMinutes: 120, matchType: 'men_doubles', courtName: '양재시민의숲',
}

describe('매칭 변경의 전 → 후 줄(0165 — DB `update_match`의 payload)', () => {
    it('`before`가 없는 옛 행(0135)은 줄이 없다 — 문장만 말한다', () => {
        expect(matchChangeLines({ ...AFTER, changed: ['when', 'court'] })).toEqual([])
    })

    it('일시 — 날짜가 바뀌면 양쪽 모두 날짜 + 시각', () => {
        const lines = matchChangeLines({ ...AFTER, changed: ['when'], before: { playedAt: '2026-12-28', playedTime: '19:00', durationMinutes: 120 } })
        expect(lines).toEqual(['일시 12.28 (월) 19:00~21:00 → 12.29 (화) 20:00~22:00'])
    })

    it('일시 — 같은 날이면 뒤쪽은 시각만(시각 · 길이만 바꾼 경우)', () => {
        expect(matchChangeLines({ ...AFTER, changed: ['when'], before: { playedAt: '2026-12-29', playedTime: '19:00', durationMinutes: 120 } }))
            .toEqual(['일시 12.29 (화) 19:00~21:00 → 20:00~22:00'])
        expect(matchChangeLines({ ...AFTER, changed: ['when'], before: { playedAt: '2026-12-29', playedTime: '20:00', durationMinutes: 90 } }))
            .toEqual(['일시 12.29 (화) 20:00~21:30 → 20:00~22:00'])
    })

    it('일시 — 시각을 모르는 쪽은 날짜만', () => {
        expect(matchChangeLines({ ...AFTER, changed: ['when'], before: { playedAt: '2026-12-28', durationMinutes: 120 } }))
            .toEqual(['일시 12.28 (월) → 12.29 (화) 20:00~22:00'])
    })

    it('코트 — 이름과 번호를 함께. 번호가 없던(없어진) 쪽은 이름만', () => {
        expect(matchChangeLines({ ...AFTER, courtNo: '1', changed: ['court'], before: { courtName: '올림픽공원', courtNo: '3' } }))
            .toEqual(['코트 올림픽공원 · 3번 코트 → 양재시민의숲 · 1번 코트'])
        expect(matchChangeLines({ ...AFTER, changed: ['court'], before: { courtName: '양재시민의숲', courtNo: '3' } }))
            .toEqual(['코트 양재시민의숲 · 3번 코트 → 양재시민의숲'])
    })

    it('코트비 — 없던 값 · 비운 값은 「미정」, 0원은 0원', () => {
        expect(matchChangeLines({ ...AFTER, courtFee: 48000, changed: ['fee'], before: { courtFee: 40000 } })).toEqual(['코트비 40,000원 → 48,000원'])
        expect(matchChangeLines({ ...AFTER, courtFee: 40000, changed: ['fee'], before: {} })).toEqual(['코트비 미정 → 40,000원'])
        expect(matchChangeLines({ ...AFTER, changed: ['fee'], before: { courtFee: 40000 } })).toEqual(['코트비 40,000원 → 미정'])
        expect(matchChangeLines({ ...AFTER, courtFee: 0, changed: ['fee'], before: { courtFee: 40000 } })).toEqual(['코트비 40,000원 → 0원'])
    })

    it('여러 항목은 일시 · 코트 · 코트비 순서로 한 줄씩 — 바뀌지 않은 항목은 줄이 없다', () => {
        const lines = matchChangeLines({
            ...AFTER, courtNo: '1', courtFee: 48000, changed: ['when', 'court', 'fee'],
            before: { playedAt: '2026-12-28', playedTime: '19:00', durationMinutes: 120, courtName: '올림픽공원', courtNo: '3', courtFee: 40000 },
        })
        expect(lines.map((l) => l.split(' ')[0])).toEqual(['일시', '코트', '코트비'])
        // `changed`에 없는 항목은 `before`에 값이 있어도 그리지 않는다(DB는 바뀐 항목의 값만 싣는다 — 이중 안전)
        expect(matchChangeLines({ ...AFTER, changed: ['fee'], courtFee: 1000, before: { playedAt: '2026-12-28', courtFee: 500 } })).toEqual(['코트비 500원 → 1,000원'])
    })
})
