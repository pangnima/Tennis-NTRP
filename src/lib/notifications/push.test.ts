import { describe, expect, it } from 'vitest'

import { lastDefinition } from '@/lib/design/testing/repo-files'
import { NOTIFICATION_TYPES, type NotificationPayload, type NotificationType } from '@/types'

import { notificationLabel } from './labels'
import {
    PUSH_JOB_LIMIT, PUSH_TYPES, buildPushMessage, isGoneStatus, isPushNotification, isPushType, notificationOpenPath, parsePushDispatchBody, parsePushTargets, pushSupport, encodePushDevice, decodePushDevice,
    homePushCardMode,
} from './push'

const ID = '11111111-1111-4111-8111-111111111111'
const PEER = '22222222-2222-4222-8222-222222222222'
const MATCH = '33333333-3333-4333-8333-333333333333'
const POST = '44444444-4444-4444-8444-444444444444'

const SNAPSHOT: NotificationPayload = {
    playedAt: '2026-12-05', playedTime: '10:00', durationMinutes: 120, matchType: 'men_doubles',
    courtName: '올림픽공원', actorName: '김철수',
}

describe('PUSH_TYPES', () => {
    it('알림 타입 안에 있다 · 겹치지 않는다 · 24종(0137 — 매칭 확정 · 경기 기록 셋 · 0139 — 주간 리포트 · 0144 — 친구 요청 · 수락 · 0151 — 클럽 넷)', () => {
        for (const t of PUSH_TYPES) expect(NOTIFICATION_TYPES).toContain(t)
        expect(new Set(PUSH_TYPES).size).toBe(PUSH_TYPES.length)
        expect(PUSH_TYPES).toHaveLength(24)
    })

    it('참가·나감은 울리지 않고, 확정과 경기 기록은 울린다(0137)', () => {
        for (const t of ['match_joined', 'match_left']) expect(isPushType(t), t).toBe(false)
        for (const t of ['match_confirmed', 'game_recorded', 'game_updated', 'game_deleted']) expect(isPushType(t), t).toBe(true)
        expect(isPushType('message_received')).toBe(true)
    })

    it('DB is_push_type(마지막으로 정의한 마이그레이션)과 같은 목록이다', () => {
        // 파일 이름을 적어 두지 않는다 — 다음 마이그레이션이 is_push_type을 고치면 저절로 그 파일을 본다(12-17)
        const { sql } = lastDefinition('is_push_type')
        const body = sql.match(/function public\.is_push_type[\s\S]*?select p_type in \(([\s\S]*?)\);/)
        expect(body, 'is_push_type 본문').not.toBeNull()
        const dbTypes = [...(body?.[1] ?? '').matchAll(/'([a-z_]+)'/g)].map((m) => m[1])
        expect([...dbTypes].sort()).toEqual([...PUSH_TYPES].sort())
    })
})

describe('isPushNotification — 알림 한 건 단위(0137)', () => {
    const at = (type: NotificationType, matchId: string | null, payload: NotificationPayload = {}) => ({ type, matchId, payload })

    it('매칭 없는 개인 기록의 기록·수정·삭제는 울린다', () => {
        for (const t of ['game_recorded', 'game_updated', 'game_deleted'] as const) expect(isPushNotification(at(t, null)), t).toBe(true)
    })

    it('매칭 보드는 첫 스코어 한 번만 — 매칭 게임의 수정·삭제는 울리지 않는다', () => {
        expect(isPushNotification(at('game_recorded', MATCH, { firstScore: true }))).toBe(true)
        expect(isPushNotification(at('game_recorded', MATCH, {}))).toBe(false)
        expect(isPushNotification(at('game_updated', MATCH, {}))).toBe(false)
        expect(isPushNotification(at('game_deleted', MATCH, {}))).toBe(false)
    })

    it('그 밖의 타입은 매칭이 있어도 그대로 울린다 · 푸시 대상이 아니면 언제나 false', () => {
        for (const t of ['match_confirmed', 'match_ended', 'match_updated', 'match_tomorrow'] as const) expect(isPushNotification(at(t, MATCH)), t).toBe(true)
        for (const t of ['match_joined', 'match_left'] as const) expect(isPushNotification(at(t, MATCH)), t).toBe(false)
        expect(isPushNotification(at('match_commented', null))).toBe(true)
    })
})

describe('buildPushMessage', () => {
    it('글자는 알림 목록과 같은 출처 — 매칭 한 줄이 있으면 둘째 줄', () => {
        const n = { id: ID, type: 'match_tomorrow' as const, payload: SNAPSHOT, matchId: MATCH, actorUserId: null }
        const msg = buildPushMessage(n)
        expect(msg.title).toBe(notificationLabel(n).title)
        expect(msg.body.startsWith(notificationLabel(n).body)).toBe(true)
        expect(msg.body).toContain('\n')
        expect(msg.body).toContain('올림픽공원')
        expect(msg.url).toBe(notificationOpenPath(ID))
    })

    it('스냅샷이 없으면 본문 한 줄', () => {
        const msg = buildPushMessage({ id: ID, type: 'message_received', payload: { actorName: '닉' }, matchId: null, actorUserId: PEER })
        expect(msg.body).not.toContain('\n')
    })

    it('묶음 키 — 쪽지는 상대마다 · 글 댓글은 글마다 · 매칭 댓글은 매칭마다 · 나머지는 알림마다', () => {
        expect(buildPushMessage({ id: ID, type: 'message_received', payload: {}, matchId: null, actorUserId: PEER }).tag).toBe(`message-${PEER}`)
        expect(buildPushMessage({ id: ID, type: 'post_commented', payload: { postId: POST }, matchId: null, actorUserId: PEER }).tag).toBe(`post-${POST}`)
        expect(buildPushMessage({ id: ID, type: 'match_commented', payload: SNAPSHOT, matchId: MATCH, actorUserId: PEER }).tag).toBe(`match-comment-${MATCH}`)
        expect(buildPushMessage({ id: ID, type: 'match_applied', payload: SNAPSHOT, matchId: MATCH, actorUserId: PEER }).tag).toBe(`notification-${ID}`)
    })

    it('모든 푸시 타입에 제목·본문이 있고 4KB 한도 안이다', () => {
        for (const type of PUSH_TYPES) {
            const msg = buildPushMessage({ id: ID, type, payload: { ...SNAPSHOT, postId: POST, postTitle: '가'.repeat(60) }, matchId: MATCH, actorUserId: PEER })
            expect(msg.title.length, type).toBeGreaterThan(0)
            expect(msg.body.length, type).toBeGreaterThan(0)
            expect(new TextEncoder().encode(JSON.stringify(msg)).length, type).toBeLessThan(3000)
        }
    })
})

describe('parsePushDispatchBody', () => {
    it('uuid만 고르고 겹치면 한 번', () => {
        expect(parsePushDispatchBody({ ids: [ID, ID, 'x', 3, null, PEER] })).toEqual([ID, PEER])
    })

    it('모양이 틀리면 빈 배열', () => {
        for (const bad of [null, 'ids', [], {}, { ids: 'x' }, { ids: null }]) expect(parsePushDispatchBody(bad)).toEqual([])
    })

    it(`${PUSH_JOB_LIMIT}개까지`, () => {
        const ids = Array.from({ length: PUSH_JOB_LIMIT + 5 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`)
        expect(parsePushDispatchBody({ ids })).toHaveLength(PUSH_JOB_LIMIT)
    })
})

describe('isGoneStatus', () => {
    it('404·410만 지운다', () => {
        expect(isGoneStatus(404)).toBe(true)
        expect(isGoneStatus(410)).toBe(true)
        for (const s of [400, 401, 403, 413, 429, 500, undefined]) expect(isGoneStatus(s)).toBe(false)
    })
})

describe('parsePushTargets', () => {
    it('endpoint·p256dh·auth가 글자인 것만', () => {
        const ok = { endpoint: 'https://push.example/a', p256dh: 'k', auth: 'a' }
        expect(parsePushTargets([ok, { endpoint: 1 }, null, 'x', { ...ok, auth: null }])).toEqual([ok])
        expect(parsePushTargets(null)).toEqual([])
        expect(parsePushTargets({})).toEqual([])
    })
})

describe('pushSupport', () => {
    const base = { serviceWorker: true, pushManager: true, notification: true, ios: false, standalone: false, permission: 'default' as const }
    it('켤 수 있으면 ready, 막았으면 denied', () => {
        expect(pushSupport(base)).toBe('ready')
        expect(pushSupport({ ...base, permission: 'granted' })).toBe('ready')
        expect(pushSupport({ ...base, permission: 'denied' })).toBe('denied')
    })
    it('아이폰 사파리 탭은 홈 화면 앱으로 안내 — 설치한 앱이면 다른 기기와 같다', () => {
        expect(pushSupport({ ...base, ios: true, pushManager: false })).toBe('ios_install')
        expect(pushSupport({ ...base, ios: true, standalone: true })).toBe('ready')
    })
    it('필요한 것이 하나라도 없으면 unsupported', () => {
        for (const k of ['serviceWorker', 'pushManager', 'notification'] as const) expect(pushSupport({ ...base, [k]: false }), k).toBe('unsupported')
    })
})

describe('homePushCardMode', () => {
    const base = { support: 'ready' as const, enabledHere: false, dismissed: false, touch: true, standalone: false }
    it('휴대폰 브라우저에서 꺼져 있으면 [알림 켜기]', () => {
        expect(homePushCardMode(base)).toBe('enable')
    })
    it('홈 화면에 추가한 앱으로 열었으면 눈에 띄는 배너 — 손가락 기기가 아니어도(설치한 PC 앱)', () => {
        expect(homePushCardMode({ ...base, standalone: true })).toBe('standalone')
        expect(homePushCardMode({ ...base, standalone: true, touch: false })).toBe('standalone')
    })
    it('아이폰 사파리 탭은 설치 안내', () => {
        expect(homePushCardMode({ ...base, support: 'ios_install' })).toBe('ios_install')
        expect(homePushCardMode({ ...base, support: 'ios_install', standalone: true })).toBe('ios_install')
    })
    it('이미 켰거나 · 닫았거나 · PC 브라우저(마우스)거나 · 아직 모르면 숨긴다', () => {
        expect(homePushCardMode({ ...base, enabledHere: true })).toBe('hidden')
        expect(homePushCardMode({ ...base, enabledHere: true, standalone: true })).toBe('hidden')
        expect(homePushCardMode({ ...base, dismissed: true })).toBe('hidden')
        expect(homePushCardMode({ ...base, dismissed: true, standalone: true })).toBe('hidden')
        expect(homePushCardMode({ ...base, support: 'ios_install', dismissed: true })).toBe('hidden')
        expect(homePushCardMode({ ...base, touch: false })).toBe('hidden')
        expect(homePushCardMode({ ...base, support: null })).toBe('hidden')
    })
    it('켤 수 없는 기기(지원 안 함 · 막음)에는 그리지 않는다 — 앱 배너도 마찬가지', () => {
        expect(homePushCardMode({ ...base, support: 'unsupported' })).toBe('hidden')
        expect(homePushCardMode({ ...base, support: 'denied' })).toBe('hidden')
        expect(homePushCardMode({ ...base, support: 'denied', standalone: true })).toBe('hidden')
    })
})

describe('push device cookie', () => {
    it('회원 id와 endpoint를 오간다(endpoint에 | 가 있어도)', () => {
        const d = { userId: ID, endpoint: 'https://push.example/a|b?c=1' }
        expect(decodePushDevice(encodePushDevice(d))).toEqual(d)
    })
    it('모양이 틀리면 null', () => {
        for (const v of [undefined, null, '', 'x', `${ID}|http://a`, `nope|https://a`, `|https://a`]) expect(decodePushDevice(v)).toBeNull()
    })
})
