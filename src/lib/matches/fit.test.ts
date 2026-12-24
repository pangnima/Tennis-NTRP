import { describe, expect, it } from 'vitest'

import { buildFitProfile, fitLabel, fitWindowStart, isFit, isFitCandidate, EMPTY_FIT_PROFILE, matchFit, sortByFit, timeBucket, type FitGame, type FitProfile, type MatchFit } from './fit'

const TODAY = '2026-12-23' // 수요일
const game = (playedAt: string, playedTime?: string, courtName?: string): FitGame => ({ playedAt, playedTime, courtName })
const times = (n: number, g: FitGame) => Array.from({ length: n }, () => g)

describe('timeBucket — 평일/주말 × 아침/오후/저녁', () => {
    it('요일과 시각으로 여섯 칸', () => {
        expect(timeBucket('2026-12-19', '09:00')).toBe('weekend:morning') // 토
        expect(timeBucket('2026-12-20', '12:00')).toBe('weekend:afternoon') // 일
        expect(timeBucket('2026-12-21', '16:00')).toBe('weekday:afternoon') // 월
        expect(timeBucket('2026-12-23', '17:00')).toBe('weekday:evening')
        expect(timeBucket('2026-12-23', '20:00:00')).toBe('weekday:evening')
    })

    it('시각을 모르면 칸이 없다', () => {
        expect(timeBucket('2026-12-23')).toBeNull()
        expect(timeBucket('2026-12-23', '')).toBeNull()
    })
})

describe('buildFitProfile — 최근 90일의 내 게임', () => {
    it('친 게임이 없으면 null — 창 밖(91일 전)의 게임은 세지 않는다', () => {
        expect(buildFitProfile([], 3.0, TODAY)).toBeNull()
        expect(fitWindowStart(TODAY)).toBe('2026-09-24')
        expect(buildFitProfile([game('2026-09-23', '20:00', '올림픽공원')], 3.0, TODAY)).toBeNull()
        expect(buildFitProfile([game('2026-09-24', '20:00', '올림픽공원')], 3.0, TODAY)).not.toBeNull()
    })

    it('시간 칸은 게임 수로 센다 — 하루에 친 여러 게임도 있는 그대로(오너 결정 12-23)', () => {
        // 토요일 아침 하루에 4게임 · 평일 저녁 사흘에 3게임 · 일요일 오후 1게임
        const profile = buildFitProfile([
            ...times(4, game('2026-12-19', '09:00')),
            game('2026-12-14', '20:00'), game('2026-12-15', '20:00'), game('2026-12-16', '20:00'),
            game('2026-12-20', '14:00'),
        ], 3.0, TODAY)
        expect(profile?.buckets).toEqual(['weekend:morning', 'weekday:evening'])
    })

    it('한 게임뿐인 칸은 버릇이 아니다 — 2게임 이상인 칸만, 위 둘까지', () => {
        expect(buildFitProfile([game('2026-12-19', '09:00')], 3.0, TODAY)?.buckets).toEqual([])
        const three = buildFitProfile([
            ...times(5, game('2026-12-19', '09:00')), ...times(3, game('2026-12-16', '20:00')), ...times(2, game('2026-12-16', '14:00')),
        ], 3.0, TODAY)
        expect(three?.buckets).toEqual(['weekend:morning', 'weekday:evening'])
    })

    it('코트는 같은 코트 판정 키로 묶어 위 셋 — 띄어쓰기가 달라도 한 코트', () => {
        const profile = buildFitProfile([
            ...times(3, game('2026-12-19', '09:00', '양재 시민의숲')), game('2026-12-18', '09:00', '양재시민의숲'),
            ...times(2, game('2026-12-17', '09:00', '올림픽공원')), game('2026-12-16', '09:00', '서남물재생센터'), game('2026-12-15', '09:00', '목동'),
            game('2026-12-14', '09:00'),
        ], 3.0, TODAY)
        expect(profile?.courts).toEqual(['양재시민의숲', '올림픽공원', '목동'])
    })

    it('NTRP가 없으면 null로 — 실력 신호를 만들지 않는다', () => {
        expect(buildFitProfile([game('2026-12-19')], null, TODAY)?.ntrp).toBeNull()
        expect(buildFitProfile([game('2026-12-19')], 0, TODAY)?.ntrp).toBeNull()
        expect(buildFitProfile([game('2026-12-19')], 2.54, TODAY)?.ntrp).toBe(2.54)
    })
})

describe('matchFit — 세 신호', () => {
    const profile: FitProfile = { ntrp: 3.0, buckets: ['weekend:morning'], courts: ['올림픽공원'] }
    const base = { memberNtrps: [3.0], playedAt: '2026-12-26', playedTime: '09:00', courtName: '올림픽 공원' }

    it('셋 다 맞으면 3점 — 까닭은 실력 · 시간 · 코트 순', () => {
        const fit = matchFit(base, profile)
        expect(fit).toEqual({ score: 3, reasons: ['skill', 'time', 'court'] })
        expect(fitLabel(fit)).toBe('실력·시간·코트 맞음')
    })

    it('실력 — 참가자 평균과의 차가 0.5 이하(경계 포함), 넘으면 아니다', () => {
        expect(matchFit({ ...base, memberNtrps: [3.5] }, profile).reasons).toContain('skill')
        expect(matchFit({ ...base, memberNtrps: [2.5, 2.5] }, profile).reasons).toContain('skill')
        expect(matchFit({ ...base, memberNtrps: [4.0, 3.5] }, profile).reasons).not.toContain('skill')
        // 평균이 맞으면 된다 — 2.0과 4.0의 평균 3.0
        expect(matchFit({ ...base, memberNtrps: [2.0, 4.0] }, profile).reasons).toContain('skill')
    })

    it('참가자의 값을 모르거나 내 값이 없으면 실력 신호가 없다', () => {
        expect(matchFit({ ...base, memberNtrps: [] }, profile).reasons).toEqual(['time', 'court'])
        expect(matchFit(base, { ...profile, ntrp: null }).reasons).toEqual(['time', 'court'])
    })

    it('시간 · 코트가 다르면 그 신호가 빠진다', () => {
        const fit = matchFit({ ...base, playedTime: '20:00', courtName: '목동' }, profile)
        expect(fit).toEqual({ score: 1, reasons: ['skill'] })
        expect(matchFit({ ...base, playedTime: undefined, courtName: undefined }, profile).reasons).toEqual(['skill'])
    })

    it('친구가 연 매칭은 그것만으로 칩이 선다 — 다른 신호와 함께면 뒤에 붙는다(0144)', () => {
        const alone = matchFit({ ...base, memberNtrps: [], playedTime: '20:00', courtName: '목동', hostIsFriend: true }, EMPTY_FIT_PROFILE)
        expect(alone).toEqual({ score: 2, reasons: [], friend: 'host' })
        expect(isFit(alone)).toBe(true)
        expect(fitLabel(alone)).toBe('친구 매칭')
        const both = matchFit({ ...base, hostIsFriend: true }, profile)
        expect(both.score).toBe(5)
        expect(fitLabel(both)).toBe('친구 매칭 · 실력·시간·코트 맞음')
        expect(fitLabel(matchFit(base, profile))).toBe('실력·시간·코트 맞음')
    })

    it('친구가 참가한 매칭은 「친구 참가」 — 호스트도 친구면 「친구 매칭」이 먼저다', () => {
        const joined = matchFit({ ...base, memberNtrps: [], playedTime: '20:00', courtName: '목동', friendJoined: true }, EMPTY_FIT_PROFILE)
        expect(joined).toEqual({ score: 2, reasons: [], friend: 'member' })
        expect(fitLabel(joined)).toBe('친구 참가')
        expect(fitLabel(matchFit({ ...base, friendJoined: true }, profile))).toBe('친구 참가 · 실력·시간·코트 맞음')
        expect(matchFit({ ...base, hostIsFriend: true, friendJoined: true }, profile).friend).toBe('host')
    })

    it('내 클럽의 매칭은 그것만으로 칩이 선다 — 친구 신호와 겹치면 클럽이 먼저고 점수는 한 번만 더한다(0152)', () => {
        const alone = matchFit({ ...base, memberNtrps: [], playedTime: '20:00', courtName: '목동', clubMatch: true }, EMPTY_FIT_PROFILE)
        expect(alone).toEqual({ score: 2, reasons: [], club: true })
        expect(isFit(alone)).toBe(true)
        expect(fitLabel(alone)).toBe('클럽 매칭')
        const withFriend = matchFit({ ...base, clubMatch: true, hostIsFriend: true }, profile)
        expect(withFriend).toEqual({ score: 5, reasons: ['skill', 'time', 'court'], friend: 'host', club: true })
        expect(fitLabel(withFriend)).toBe('클럽 매칭 · 실력·시간·코트 맞음')
        expect(matchFit({ ...base, clubMatch: false }, profile)).toEqual({ score: 3, reasons: ['skill', 'time', 'court'] })
    })

    it('칩은 둘 이상 맞을 때만', () => {
        expect(isFit({ score: 1, reasons: ['skill'] })).toBe(false)
        expect(isFit({ score: 2, reasons: ['skill', 'time'] })).toBe(true)
        expect(isFit(undefined)).toBe(false)
        expect(fitLabel({ score: 2, reasons: ['court', 'skill'] })).toBe('실력·코트 맞음')
    })
})

describe('isFitCandidate — 내가 새로 들어갈 수 있는 공개 매칭만', () => {
    const NOW = new Date('2026-12-23T10:00:00+09:00')
    const open = { hosted: false, joined: false, applied: false, isListed: true, memberCount: 2, capacity: 4, playedAt: '2026-12-26', playedTime: '09:00' }

    it('열려 있는 공개 매칭', () => {
        expect(isFitCandidate(open, NOW)).toBe(true)
    })

    it.each([
        ['내가 호스트', { hosted: true }],
        ['참가 중', { joined: true }],
        ['신청 중', { applied: true }],
        ['비공개', { isListed: false }],
        ['확정됨', { confirmedAt: '2026-12-22T00:00:00Z' }],
        ['모집 마감', { closedAt: '2026-12-22T00:00:00Z' }],
        ['정원이 참', { memberCount: 4 }],
        ['이미 시작', { playedAt: '2026-12-23', playedTime: '09:00' }],
    ])('%s이면 후보가 아니다', (_name, patch) => {
        expect(isFitCandidate({ ...open, ...patch }, NOW)).toBe(false)
    })
})

describe('sortByFit — 맞는 신호가 많은 순 → 임박순', () => {
    it('점수가 같으면 날짜 · 시각이 빠른 것이 먼저, 판정이 없는 매칭은 0점', () => {
        const matches = [
            { id: 'a', playedAt: '2026-12-24', playedTime: '09:00' },
            { id: 'b', playedAt: '2026-12-27', playedTime: '09:00' },
            { id: 'c', playedAt: '2026-12-25', playedTime: '20:00' },
            { id: 'd', playedAt: '2026-12-25', playedTime: '09:00' },
        ]
        const fits = new Map<string, MatchFit>([
            ['b', { score: 3, reasons: ['skill', 'time', 'court'] }],
            ['c', { score: 2, reasons: ['skill', 'time'] }],
            ['d', { score: 2, reasons: ['skill', 'court'] }],
        ])
        expect(sortByFit(matches, fits).map((m) => m.id)).toEqual(['b', 'd', 'c', 'a'])
        expect(matches.map((m) => m.id)).toEqual(['a', 'b', 'c', 'd'])
    })
})
