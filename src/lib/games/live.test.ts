import { describe, expect, it } from 'vitest'

import type { Game } from '@/types'

import { guestKey } from './board'
import { continueDefaults, isLiveNow, parseRecordMode, pickLiveMatch, pickLiveSession } from './live'

/** KST 시각 → Date */
const kst = (day: string, time: string) => new Date(`${day}T${time}:00+09:00`)

describe('isLiveNow — 시작 30분 전 ~ 종료 1시간 30분 뒤', () => {
    const w = { playedAt: '2026-12-14', playedTime: '14:00', durationMinutes: 120 }
    it('양끝을 포함한다', () => {
        expect(isLiveNow(w, kst('2026-12-14', '13:29'))).toBe(false)
        expect(isLiveNow(w, kst('2026-12-14', '13:30'))).toBe(true)
        expect(isLiveNow(w, kst('2026-12-14', '15:00'))).toBe(true)
        expect(isLiveNow(w, kst('2026-12-14', '17:30'))).toBe(true)
        expect(isLiveNow(w, kst('2026-12-14', '17:31'))).toBe(false)
    })
    it('자정을 넘기는 경기도 이어진다', () => {
        const late = { playedAt: '2026-12-14', playedTime: '23:00', durationMinutes: 120 }
        expect(isLiveNow(late, kst('2026-12-15', '02:30'))).toBe(true)
        expect(isLiveNow(late, kst('2026-12-15', '02:31'))).toBe(false)
    })
    it('길이가 없으면 2시간으로 센다(직접 기록)', () => {
        const noLength = { playedAt: '2026-12-14', playedTime: '14:00' }
        expect(isLiveNow(noLength, kst('2026-12-14', '17:30'))).toBe(true)
        expect(isLiveNow(noLength, kst('2026-12-14', '17:31'))).toBe(false)
    })
    it('시각을 모르면 그날 전체(전날 23:30 ~ 다음 날 01:30)', () => {
        const day = { playedAt: '2026-12-14', durationMinutes: 120 }
        expect(isLiveNow(day, kst('2026-12-13', '23:29'))).toBe(false)
        expect(isLiveNow(day, kst('2026-12-14', '09:00'))).toBe(true)
        expect(isLiveNow(day, kst('2026-12-15', '01:30'))).toBe(true)
        expect(isLiveNow(day, kst('2026-12-15', '01:31'))).toBe(false)
    })
})

describe('pickLiveMatch — 지금 치는 매칭', () => {
    const match = (id: string, time: string, extra: { confirmedAt?: string } = {}) =>
        ({ id, playedAt: '2026-12-14', playedTime: time, durationMinutes: 120, ...extra })

    it('범위 안의 매칭을 고르고, 없으면 null', () => {
        const list = [match('a', '14:00')]
        expect(pickLiveMatch(list, kst('2026-12-14', '15:00'))?.id).toBe('a')
        expect(pickLiveMatch(list, kst('2026-12-14', '09:00'))).toBeNull()
        expect(pickLiveMatch([], kst('2026-12-14', '15:00'))).toBeNull()
    })
    it('확정된 매칭은 치는 중이 아니다', () => {
        expect(pickLiveMatch([match('a', '14:00', { confirmedAt: '2026-12-14T06:00:00Z' })], kst('2026-12-14', '15:00'))).toBeNull()
    })
    it('둘이면 가장 최근에 시작한 것 — 앞 매칭이 끝난 뒤 다음 매칭이 시작하기 전에는 앞 매칭', () => {
        const list = [match('morning', '10:00'), match('noon', '13:00')]
        expect(pickLiveMatch(list, kst('2026-12-14', '12:40'))?.id).toBe('morning')
        expect(pickLiveMatch(list, kst('2026-12-14', '13:00'))?.id).toBe('noon')
    })
    it('시작한 것이 없으면 곧 시작할 것', () => {
        const list = [match('later', '14:40'), match('soon', '14:30')]
        expect(pickLiveMatch(list, kst('2026-12-14', '14:20'))?.id).toBe('soon')
    })
})

const direct = (id: string, createdAt: string, extra: Partial<Game> = {}): Game => ({
    id, createdBy: 'me', matchType: 'men_doubles', playedAt: '2026-12-14', playedTime: '14:00', durationMinutes: 120,
    courtName: '양재시민의숲', sets: [{ t1: 6, t2: 4, t1Ad: 2, t2Ad: 2 }],
    players: [
        { team: 1, slot: 1, userId: 'me', name: '나' }, { team: 1, slot: 2, userId: 'b', name: '비', ntrp: 3 },
        { team: 2, slot: 1, userId: 'c', name: '씨' }, { team: 2, slot: 2, name: '손님', ntrp: 2.5, hand: 'left', gender: 'male' },
    ],
    locked: false, createdAt, ...extra,
})

describe('pickLiveSession — 오늘 적던 직접 기록 자리', () => {
    const now = kst('2026-12-14', '15:10')
    it('같은 묶음의 게임을 1게임부터 돌려준다', () => {
        const games = [direct('g2', '2026-12-14T06:00:00Z'), direct('g1', '2026-12-14T05:30:00Z')]
        expect(pickLiveSession(games, now)?.map((g) => g.id)).toEqual(['g1', 'g2'])
    })
    it('매칭 게임 · 다른 날 · 범위 밖의 기록은 잇지 않는다', () => {
        expect(pickLiveSession([direct('m', '2026-12-14T06:00:00Z', { matchId: 'match-1' })], now)).toBeNull()
        expect(pickLiveSession([direct('y', '2026-12-13T06:00:00Z', { playedAt: '2026-12-13' })], now)).toBeNull()
        expect(pickLiveSession([direct('am', '2026-12-14T01:00:00Z', { playedTime: '09:00' })], now)).toBeNull()
    })
    it('범위 안의 자리가 둘이면 가장 최근에 적은 쪽 — 다른 코트의 게임은 섞이지 않는다', () => {
        const games = [
            direct('a1', '2026-12-14T05:30:00Z'),
            direct('b1', '2026-12-14T06:05:00Z', { courtName: '올림픽공원' }),
            direct('a2', '2026-12-14T05:50:00Z'),
        ]
        expect(pickLiveSession(games, now)?.map((g) => g.id)).toEqual(['b1'])
    })
})

describe('continueDefaults — 이어 적는 폼의 초기값', () => {
    it('경기 정보 · 참가자(나 제외, 회원/비회원) · 직전 게임의 자리 · 게임 수', () => {
        const d = continueDefaults([direct('g1', '2026-12-14T05:30:00Z', { surface: 'hard', courtNo: '3' })], 'me')
        expect(d).toMatchObject({
            matchType: 'men_doubles', playedAt: '2026-12-14', playedTime: '14:00', duration: 120, surface: 'hard', courtName: '양재시민의숲', courtNo: '3', count: 1,
        })
        expect(d.members.map((p) => p.key)).toEqual(['b', 'c'])
        expect(d.guests).toEqual([{ key: guestKey('손님'), userId: undefined, name: '손님', ntrp: 2.5, hand: 'left', gender: 'male', isMember: false }])
        expect(d.slots).toEqual(['me', 'b', 'c', guestKey('손님')])
    })
    it('자리는 마지막 게임의 것, 풀은 묶음 전체의 사람', () => {
        const second = direct('g2', '2026-12-14T06:00:00Z', {
            players: [
                { team: 1, slot: 1, userId: 'me', name: '나' }, { team: 1, slot: 2, userId: 'd', name: '디' },
                { team: 2, slot: 1, userId: 'b', name: '비' }, { team: 2, slot: 2, userId: 'c', name: '씨' },
            ],
        })
        const d = continueDefaults([direct('g1', '2026-12-14T05:30:00Z'), second], 'me')
        expect(d.slots).toEqual(['me', 'd', 'b', 'c'])
        expect(d.members.map((p) => p.key)).toEqual(['b', 'c', 'd'])
        expect(d.guests.map((p) => p.name)).toEqual(['손님'])
        expect(d.count).toBe(2)
    })
    it('탈퇴한 회원은 풀에서 빠지고 그 자리는 빈다', () => {
        const g = direct('g1', '2026-12-14T05:30:00Z')
        const gone = { ...g, players: g.players.map((p) => (p.userId === 'b' ? { ...p, deleted: true } : p)) }
        const d = continueDefaults([gone], 'me')
        expect(d.members.map((p) => p.key)).toEqual(['c'])
        expect(d.slots).toEqual(['me', null, 'c', guestKey('손님')])
    })
    it('첫 slot이 애드로 저장된 팀은 두 자리를 바꿔 「둘째 자리 = 백」에 맞춘다', () => {
        const d = continueDefaults([direct('g1', '2026-12-14T05:30:00Z', { sets: [{ t1: 6, t2: 4, t1Ad: 1, t2Ad: 2 }] })], 'me')
        expect(d.slots).toEqual(['b', 'me', 'c', guestKey('손님')])
    })
    it('시각·표면·코트가 없는 기록도 빈 값으로 채운다', () => {
        const d = continueDefaults([direct('g1', '2026-12-14T05:30:00Z', { playedTime: undefined, courtName: undefined, durationMinutes: undefined })], 'me')
        expect(d).toMatchObject({ playedTime: '', surface: '', courtName: '', courtNo: '', duration: undefined })
    })
})

describe('parseRecordMode', () => {
    it('new만 빈 폼, 나머지는 auto', () => {
        expect(parseRecordMode('new')).toBe('new')
        expect(parseRecordMode(undefined)).toBe('auto')
        expect(parseRecordMode('direct')).toBe('auto')
    })
})
