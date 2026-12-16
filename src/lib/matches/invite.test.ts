import { describe, expect, it } from 'vitest'

import { fromGames, guestKey } from '@/lib/games/board'

import {
    claimClosedText, claimDeadlineText, guestClaimCopy, INVITE_BLOCKED_TEXT, inviteBlockedPath, inviteBlockedReason, inviteClaimOpen, invitedMatchPath,
    inviteGuestCookie, inviteJoinBlocked, inviteMeCookie, isGuestKey, toInviteView,
} from './invite'

const MATCH_ROW = {
    id: 'm1', title: '혼복 모임', match_type: 'mixed_doubles', played_at: '2026-11-30', played_time: '10:00:00', duration_minutes: 120,
    surface: 'hard', court_name: '목동 실내코트', court_no: '12', court_fee: 40000, capacity: 4, notes: '캔볼 5000원',
    is_listed: true, confirmed_at: null, closed_at: null, created_at: '2026-11-27T00:00:00Z',
}
const PAYLOAD = {
    match: MATCH_ROW,
    hostName: '남자08',
    roster: [
        { key: 'aaa111', name: '남자08', gender: 'male', kind: 'host', deleted: false },
        { key: 'bbb222', name: '여자02', gender: 'female', kind: 'member', deleted: false },
        { key: 'guest:김손님', name: '김손님', gender: 'male', kind: 'guest', deleted: false },
    ],
    games: [{
        sets: [{ t1: 6, t2: 4, t1Ad: 2, t2Ad: 2 }],
        players: [
            { team: 1, slot: 1, member: true, key: 'aaa111', name: '남자08', gender: 'male' },
            { team: 1, slot: 2, member: false, key: 'guest:김손님', name: '김손님', gender: 'male' },
            { team: 2, slot: 1, member: true, key: 'bbb222', name: '여자02', gender: 'female' },
            { team: 2, slot: 2, member: false, key: 'guest:나간손님', name: '나간손님', gender: null },
        ],
    }],
}

describe('초대 링크로 읽는 매칭(0108)', () => {
    it('DB 결과를 매칭·명단·읽기 전용 보드의 모양으로 바꾼다', () => {
        const view = toInviteView(PAYLOAD)
        expect(view?.match).toMatchObject({ id: 'm1', title: '혼복 모임', playedTime: '10:00', capacity: 4, courtFee: 40000, hostId: '' })
        // 회원 이름은 「김*수」만(12-15 밤 — 비로그인도 여는 화면, 닉네임도 주지 않는다). 비회원은 적은 이름 그대로
        expect(view?.hostName).toBe('남**8')
        expect(view?.roster.map((r) => r.kind)).toEqual(['host', 'member', 'guest'])
        // 회원은 초대용 key를 userId 자리에 싣는다(진짜 회원 id가 아니다) — 비회원은 이름이 키
        expect(view?.pool).toEqual([
            { key: 'aaa111', userId: 'aaa111', name: '남**8', gender: 'male', isMember: true },
            { key: 'bbb222', userId: 'bbb222', name: '여**2', gender: 'female', isMember: true },
            { key: guestKey('김손님'), userId: undefined, name: '김손님', gender: 'male', isMember: false },
        ])
    })

    it('보드가 그대로 읽는다 — 명단에 없는(뺀) 비회원도 게임에는 남는다', () => {
        const view = toInviteView(PAYLOAD)!
        const { rows, pool } = fromGames(view.games, view.pool, view.match.matchType)
        expect(rows[0].slots).toEqual(['aaa111', guestKey('김손님'), 'bbb222', guestKey('나간손님')])
        expect(rows[0].score).toEqual({ t1: '6', t2: '4' })
        expect(pool.map((p) => p.name)).toEqual(['남**8', '여**2', '김손님', '나간손님'])
        expect(JSON.stringify(view)).not.toMatch(/남자08|여자02/)
    })

    it('이 기기가 기억하는 비회원(0109) — 등록한 기기는 owner, 이름만 고른 기기는 보기 전용', () => {
        expect(toInviteView(PAYLOAD)?.me).toBeUndefined()
        expect(toInviteView({ ...PAYLOAD, meKey: 'guest:김손님' })?.me).toEqual({ key: 'guest:김손님', name: '김손님', owner: true })
        expect(toInviteView(PAYLOAD, ' 김손님 ')?.me).toEqual({ key: 'guest:김손님', name: '김손님', owner: false })
        // 등록한 기기가 먼저다 · 명단에 없는 이름과 회원 이름은 인정하지 않는다
        expect(toInviteView({ ...PAYLOAD, meKey: 'guest:김손님' }, '나간손님')?.me?.owner).toBe(true)
        expect(toInviteView(PAYLOAD, '나간손님')?.me).toBeUndefined()
        expect(toInviteView(PAYLOAD, '남자08')?.me).toBeUndefined()
        expect(toInviteView({ ...PAYLOAD, meKey: 'guest:나간손님' })?.me).toBeUndefined()
    })

    it('쿠키 이름은 토큰마다 — 주소에서 온 값이라 글자·숫자만 쓴다', () => {
        expect(inviteGuestCookie('c6168fef19144175ac8b5b8071b42433')).toBe('invite_guest_c6168fef19144175')
        expect(inviteMeCookie('ab;c=d e/12')).toBe('invite_me_abcde12')
    })

    it('없는 토큰(null)·깨진 값은 null', () => {
        expect(toInviteView(null)).toBeNull()
        expect(toInviteView({ match: {} })).toBeNull()
    })

    it('새로 참가할 수 있나 — 확정·모집 마감·정원', () => {
        const view = toInviteView(PAYLOAD)!
        expect(inviteJoinBlocked(view)).toBe(false)
        expect(inviteJoinBlocked({ ...view, roster: [...view.roster, { key: 'guest:x', name: 'x', kind: 'guest', deleted: false }] })).toBe(true)
        expect(inviteJoinBlocked({ ...view, match: { ...view.match, closedAt: '2026-11-27T01:00:00Z' } })).toBe(true)
        expect(inviteJoinBlocked({ ...view, match: { ...view.match, confirmedAt: '2026-11-27T01:00:00Z' } })).toBe(true)
    })

    it('막힌 까닭은 하나 — 확정 → 모집 마감 → 정원 순(로그인 회원의 회원 보기가 한 줄로 말한다, 12-16)', () => {
        const view = toInviteView(PAYLOAD)!
        const full = { ...view, roster: [...view.roster, { key: 'guest:x', name: 'x', kind: 'guest' as const, deleted: false }] }
        expect(inviteBlockedReason(view)).toBeNull()
        expect(inviteBlockedReason(full)).toBe('full')
        expect(inviteBlockedReason({ ...full, match: { ...full.match, closedAt: '2026-11-27T01:00:00Z' } })).toBe('closed')
        expect(inviteBlockedReason({ ...full, match: { ...full.match, closedAt: '2026-11-27T01:00:00Z', confirmedAt: '2026-11-27T02:00:00Z' } })).toBe('confirmed')
        expect(INVITE_BLOCKED_TEXT.full).toContain('정원')
    })

    it('착지 주소 — 막히면 초대 화면의 회원 보기, 승계했으면 상세에 한 줄(착지 라우트와 로그인 직후가 같은 주소)', () => {
        expect(inviteBlockedPath('ab/c')).toBe('/invite/ab%2Fc?join=blocked')
        expect(invitedMatchPath('m1', true)).toBe('/matches/m1?notice=guest-claimed')
        expect(invitedMatchPath('m1', false)).toBe('/matches/m1')
    })
})

describe('비회원 자리를 회원 계정으로 승계(0130~0132)', () => {
    it('등록한 기기의 열쇠는 DB가 준 비회원 id(uuid) 모양만 — 다른 모양은 id로 넘기지 않는다(이름 열쇠는 따로, 0131)', () => {
        expect(isGuestKey('9eb3d202-076e-4f0b-9989-315e216ff04b')).toBe(true)
        expect(isGuestKey('9EB3D202-076E-4F0B-9989-315E216FF04B')).toBe(true)
        expect(isGuestKey(undefined)).toBe(false)
        expect(isGuestKey('')).toBe(false)
        expect(isGuestKey('guest:김손님')).toBe(false)
        expect(isGuestKey('9eb3d202-076e-4f0b-9989-315e216ff04')).toBe(false)
        expect(isGuestKey(' 9eb3d202-076e-4f0b-9989-315e216ff04b')).toBe(false)
    })

    it('가입·로그인 직전에 **어떤 이름**의 기록이 오는지 말한다', () => {
        expect(guestClaimCopy('게스트A')).toBe('「게스트A」 이름으로 남긴 대진·스코어가 내 계정으로 이어집니다.')
        expect(guestClaimCopy('김손님')).toContain('김손님')
    })

    it('승계는 **최종 확정 전에만**(0132) — 모집 마감·정원과는 상관없다(자리 수가 그대로다)', () => {
        const view = toInviteView(PAYLOAD)!
        const now = new Date('2026-11-30T05:00:00Z') // 경기(10:00~12:00 KST)가 끝난 날 14:00 KST
        expect(inviteClaimOpen(view, now)).toBe(true)
        // 4/4로 찼거나 모집을 마감해도 가져올 수 있다 — 새로 참가하는 것(`inviteJoinBlocked`)과 다른 규칙이다
        const closed = { ...view, match: { ...view.match, closedAt: '2026-11-27T01:00:00Z' } }
        expect(inviteJoinBlocked(closed)).toBe(true)
        expect(inviteClaimOpen(closed, now)).toBe(true)
        expect(inviteClaimOpen({ match: { ...view.match, confirmedAt: '2026-11-27T01:00:00Z' } }, now)).toBe(false)
    })

    it('승계의 기한은 **자동 확정 시각(경기 종료 + 24시간)**이다(0133) — 확정 표시가 아직 없어도 닫힌다', () => {
        const view = toInviteView(PAYLOAD)!
        // 11.30 10:00 + 2시간 = 12:00 종료 → 12.01 12:00 KST(03:00Z)에 닫힌다
        expect(inviteClaimOpen(view, new Date('2026-12-01T02:59:00Z'))).toBe(true)
        expect(inviteClaimOpen(view, new Date('2026-12-01T03:00:00Z'))).toBe(false)
        expect(claimDeadlineText(view.match)).toBe('12월 1일 (화) 12:00까지만 가져올 수 있습니다(경기 종료 24시간 뒤). 호스트가 먼저 최종 확정하면 그때 닫힙니다.')
        expect(claimClosedText(true)).toContain('확정된 매칭')
        expect(claimClosedText(false)).toContain('24시간이 지나')
    })
})
