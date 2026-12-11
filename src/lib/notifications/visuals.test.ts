import { describe, expect, it } from 'vitest'

import { EVENT_TONE, EVENT_TONES } from '@/lib/design/event-visual'
import { systemCommentVisual } from '@/lib/matches/comments'
import { NOTIFICATION_TYPES, type NotificationType } from '@/types'

import { FALLBACK_VISUAL, notificationVisual } from './visuals'

describe('notificationVisual', () => {
    it('모든 타입에 제 아이콘과 톤이 있다 — 기본 그림(종)으로 떨어지는 타입이 없다', () => {
        for (const type of NOTIFICATION_TYPES) {
            const visual = notificationVisual({ type, payload: {} })
            expect(visual.icon, type).toBeDefined()
            expect(visual.icon, type).not.toBe(FALLBACK_VISUAL.icon)
            expect(Object.keys(EVENT_TONE), type).toContain(visual.tone)
        }
    })

    it('정산 알림의 그림은 자동 댓글의 그림이다 — 종과 댓글에서 같은 일이 같은 그림으로 보인다', () => {
        expect(notificationVisual({ type: 'match_settlement', payload: { event: 'started' } })).toBe(systemCommentVisual('settlement_started'))
        expect(notificationVisual({ type: 'match_settlement', payload: { event: 'paid' } })).toBe(systemCommentVisual('payment_paid'))
    })

    it('정산 시작과 정산 완료는 아이콘도 톤도 다르다', () => {
        const started = notificationVisual({ type: 'match_settlement', payload: { event: 'started' } })
        const paid = notificationVisual({ type: 'match_settlement', payload: { event: 'paid' } })
        expect(started.icon).not.toBe(paid.icon)
        expect(started.tone).toBe('attention')
        expect(paid.tone).toBe('done')
    })

    it('모르는 타입(배포 순서가 어긋난 순간)은 기본 그림이다', () => {
        expect(notificationVisual({ type: 'something_new' as NotificationType, payload: {} })).toBe(FALLBACK_VISUAL)
    })
})

describe('사건 톤', () => {
    it('단계표(EVENT_TONES)는 톤 넷을 한 번씩 말한다', () => {
        expect(EVENT_TONES.map((t) => t.tone).sort()).toEqual(Object.keys(EVENT_TONE).sort())
    })

    it('아이콘 색은 글자색이 아니라 stroke로 싣는다 — 드롭다운의 포커스가 자식 글자색을 덮는다', () => {
        for (const [tone, cls] of Object.entries(EVENT_TONE)) {
            expect(cls.icon, tone).toMatch(/^stroke-/)
            expect(cls.circle, tone).not.toMatch(/(^|\s)text-/)
        }
    })
})
