import { describe, expect, it } from 'vitest'

import {
    confirmGuide, endTimeOptions, formatDeadline, formatDurationLabel, formatMatchHours, formatMatchWhen, hasStarted, isRecruitmentClosed, MATCH_STATUS_LABEL, showsClosedChip,
    matchAutoConfirmAt, matchEndAt, matchStartAt, matchStatus, matchTitle, nextMatchStart, splitMatchesByEnd,
} from './when'

describe('매칭 시간 표기', () => {
    it('시작 + 소요 시간 → 구간, 자정을 넘겨도 선다', () => {
        expect(formatMatchHours('10:00', 120)).toBe('10:00~12:00')
        expect(formatMatchHours('23:00:00', 90)).toBe('23:00~00:30')
        expect(formatMatchHours(undefined, 120)).toBe('')
    })

    it('소요 시간 라벨', () => {
        expect(formatDurationLabel(120)).toBe('2시간')
        expect(formatDurationLabel(90)).toBe('1시간 30분')
    })

    it('일시는 목록의 날짜 칸과 같은 모양 — 「11.25 (수) 10:00~12:00」', () => {
        expect(formatMatchWhen({ playedAt: '2026-11-25', playedTime: '10:00', durationMinutes: 120 })).toBe('11.25 (수) 10:00~12:00')
        expect(formatMatchWhen({ playedAt: '2026-11-25', durationMinutes: 120 })).toBe('11.25 (수)')
    })

    it('제목 = 일시 · 코트 · 종목', () => {
        const title = matchTitle({ playedAt: '2026-11-25', playedTime: '10:00', durationMinutes: 120, courtName: '장충', matchType: 'singles' })
        expect(title).toContain('10:00~12:00')
        expect(title).toContain('장충')
        expect(title).toContain('단식')
    })
})

describe('matchStartAt · isRecruitmentClosed — DB match_start_at의 거울', () => {
    it('시작 시각(KST), 시각을 모르면 그날 끝', () => {
        expect(matchStartAt({ playedAt: '2026-11-25', playedTime: '10:00' }).toISOString()).toBe('2026-11-25T01:00:00.000Z')
        expect(matchStartAt({ playedAt: '2026-11-25' }).toISOString()).toBe('2026-11-25T15:00:00.000Z')
    })
    it('시작이 지났거나 확정됐거나 호스트가 모집 마감했으면 닫힌다', () => {
        const m = { playedAt: '2026-11-25', playedTime: '10:00' }
        expect(isRecruitmentClosed(m, new Date('2026-11-25T00:59:00Z'))).toBe(false)
        expect(isRecruitmentClosed(m, new Date('2026-11-25T01:00:00Z'))).toBe(true)
        expect(isRecruitmentClosed({ ...m, confirmedAt: '2026-11-20T00:00:00Z' }, new Date('2026-11-01T00:00:00Z'))).toBe(true)
        expect(isRecruitmentClosed({ ...m, closedAt: '2026-11-20T00:00:00Z' }, new Date('2026-11-01T00:00:00Z'))).toBe(true)
    })
    it('정원이 차면 닫힌다(0104) — 인원을 모르면(비공개 참가 전) 열린 것으로 둔다', () => {
        const m = { playedAt: '2026-11-25', playedTime: '10:00', capacity: 4 }
        const before = new Date('2026-11-01T00:00:00Z')
        expect(isRecruitmentClosed(m, before, 3)).toBe(false)
        expect(isRecruitmentClosed(m, before, 4)).toBe(true)
        expect(isRecruitmentClosed(m, before, null)).toBe(false)
        expect(isRecruitmentClosed(m, before)).toBe(false)
    })
})

describe('matchEndAt — DB match_end_at의 거울', () => {
    it('시각이 있으면 시작 + 소요 시간(KST)', () => {
        expect(matchEndAt({ playedAt: '2026-11-25', playedTime: '10:00', durationMinutes: 120 }).toISOString()).toBe('2026-11-25T03:00:00.000Z')
    })
    it('시각을 모르면 그날이 끝날 때', () => {
        expect(matchEndAt({ playedAt: '2026-11-25', durationMinutes: 120 }).toISOString()).toBe('2026-11-25T15:00:00.000Z')
    })
    it('상태는 둘', () => {
        expect(matchStatus({})).toBe('unconfirmed')
        expect(matchStatus({ confirmedAt: '2026-11-25T00:00:00Z' })).toBe('confirmed')
    })
    it('상태 라벨은 「확정 전 · 확정됨」 — 「진행 중」을 쓰지 않는다(12-14)', () => {
        expect(MATCH_STATUS_LABEL).toEqual({ unconfirmed: '확정 전', confirmed: '확정됨' })
    })
})

describe('splitMatchesByEnd — 일정이 끝나면 지난 쪽', () => {
    const m = (playedAt: string, playedTime?: string, durationMinutes = 120) => ({ playedAt, playedTime, durationMinutes })
    const now = new Date('2026-11-26T05:00:00Z') // 11-26 14:00 KST
    it('끝난 매칭은 지난 쪽(오늘 오전 경기 포함), 진행 중·시각 미정(그날 끝까지)은 다가오는 쪽', () => {
        const { upcoming, past } = splitMatchesByEnd(
            [m('2026-12-05', '10:00'), m('2026-11-20'), m('2026-11-26', '18:00'), m('2026-11-26', '13:00'), m('2026-11-26', '09:00'), m('2026-11-26'), m('2026-11-25')],
            now,
        )
        expect(upcoming.map((x) => `${x.playedAt} ${x.playedTime ?? ''}`.trim())).toEqual(['2026-11-26', '2026-11-26 13:00', '2026-11-26 18:00', '2026-12-05 10:00'])
        expect(past.map((x) => `${x.playedAt} ${x.playedTime ?? ''}`.trim())).toEqual(['2026-11-26 09:00', '2026-11-25', '2026-11-20'])
    })
    it('끝나는 순간부터 지난 쪽', () => {
        const at = new Date('2026-11-26T03:00:00Z') // 12:00 KST
        expect(splitMatchesByEnd([m('2026-11-26', '10:00')], at).past).toHaveLength(1)
        expect(splitMatchesByEnd([m('2026-11-26', '10:00')], new Date(at.getTime() - 1)).upcoming).toHaveLength(1)
    })
})
describe('매칭 폼 — 종료 시각 · 기본 일시 · 시작 여부', () => {
    it('endTimeOptions — 시작 + 길이, 30분 단위·자정 넘김, 값은 길이(분)', () => {
        const opts = endTimeOptions('16:00')
        expect(opts.find((o) => o.value === '120')?.label).toBe('18:00 (2시간)')
        expect(opts.find((o) => o.value === '90')?.label).toBe('17:30 (1시간 30분)')
        expect(endTimeOptions('23:00').find((o) => o.value === '120')?.label).toBe('다음 날 01:00 (2시간)')
        expect(endTimeOptions('22:00').find((o) => o.value === '120')?.label).toBe('다음 날 00:00 (2시간)')
        expect(endTimeOptions('').find((o) => o.value === '120')?.label).toBe('(2시간)')
        expect(endTimeOptions('23:00').find((o) => o.value === '120')).toMatchObject({ end: '01:00', nextDay: true })
        expect(endTimeOptions('16:00').find((o) => o.value === '120')).toMatchObject({ end: '18:00', nextDay: false })
    })
    it('nextMatchStart — 다음 정각(KST), 23시 이후면 다음 날 9시', () => {
        expect(nextMatchStart(new Date('2026-11-26T06:20:00Z'))).toEqual({ playedAt: '2026-11-26', playedTime: '16:00' }) // 15:20 KST
        expect(nextMatchStart(new Date('2026-11-26T12:10:00Z'))).toEqual({ playedAt: '2026-11-26', playedTime: '22:00' }) // 21:10 KST
        expect(nextMatchStart(new Date('2026-11-26T13:10:00Z'))).toEqual({ playedAt: '2026-11-27', playedTime: '09:00' }) // 22:10 KST → 23시는 늦다
        expect(nextMatchStart(new Date('2026-11-26T14:30:00Z'))).toEqual({ playedAt: '2026-11-27', playedTime: '09:00' }) // 23:30 KST
        expect(nextMatchStart(new Date('2026-11-26T15:30:00Z'))).toEqual({ playedAt: '2026-11-27', playedTime: '09:00' }) // 00:30 KST(이미 27일) — 새벽은 그날 9시
        expect(nextMatchStart(new Date('2026-11-26T22:10:00Z'))).toEqual({ playedAt: '2026-11-27', playedTime: '08:00' }) // 07:10 KST
    })
    it('hasStarted — 시작 시각이 지금이거나 지났으면 true, 비면 false', () => {
        const now = new Date('2026-11-26T06:00:00Z') // 15:00 KST
        expect(hasStarted({ playedAt: '2026-11-26', playedTime: '15:00' }, now)).toBe(true)
        expect(hasStarted({ playedAt: '2026-11-26', playedTime: '14:00' }, now)).toBe(true)
        expect(hasStarted({ playedAt: '2026-11-26', playedTime: '16:00' }, now)).toBe(false)
        expect(hasStarted({ playedAt: '2026-11-26', playedTime: '' }, now)).toBe(false)
    })
})

describe('자동 확정 시각 — 경기 종료 + 24시간(0133, DB match_auto_confirm_at의 거울)', () => {
    const match = { playedAt: '2026-12-15', playedTime: '18:30', durationMinutes: 120 }

    it('종료 + 24시간 — 시각을 모르면 그날 끝 + 24시간', () => {
        expect(matchAutoConfirmAt(match).toISOString()).toBe('2026-12-16T11:30:00.000Z') // 12.16 20:30 KST
        expect(matchAutoConfirmAt({ playedAt: '2026-12-15', playedTime: undefined, durationMinutes: 120 }).toISOString()).toBe('2026-12-16T15:00:00.000Z') // 12.17 00:00 KST
        // 자정을 넘기는 경기 — 종료가 다음 날이면 기한도 그만큼 뒤다
        expect(matchAutoConfirmAt({ playedAt: '2026-12-15', playedTime: '23:00', durationMinutes: 120 }).toISOString()).toBe('2026-12-16T16:00:00.000Z')
    })

    it('기한 표기는 KST · 요일까지', () => {
        expect(formatDeadline(matchAutoConfirmAt(match))).toBe('12월 16일 (수) 20:30')
        expect(formatDeadline(new Date('2026-12-31T15:05:00Z'))).toBe('1월 1일 (금) 00:05')
    })

    it('기록 마무리 — 기한 전에는 스코어가 있을 때만 말한다', () => {
        const before = new Date('2026-12-16T11:29:00Z')
        expect(confirmGuide(match, { hasScore: false, isHost: true }, before)).toBeNull()
        expect(confirmGuide(match, { hasScore: false, isHost: false }, before)).toBeNull()
    })

    it('기록 마무리 — 호스트에게는 확인하고 [최종 확정], 누르지 않아도 되는 시각', () => {
        const guide = confirmGuide(match, { hasScore: true, isHost: true }, new Date('2026-12-16T11:29:00Z'))
        expect(guide).toMatchObject({ overdue: false, canConfirm: true })
        expect(guide?.text).toContain('맞으면 [최종 확정]을 눌러')
        expect(guide?.text).toContain('12월 16일 (수) 20:30에 자동으로 확정됩니다')
    })

    it('기록 마무리 — 참가자에게는 버튼 없이 [수정]과 잠기는 때만(0118 — 잠그는 손은 호스트 하나)', () => {
        const guide = confirmGuide(match, { hasScore: true, isHost: false }, new Date('2026-12-16T11:29:00Z'))
        expect(guide).toMatchObject({ overdue: false, canConfirm: false })
        expect(guide?.text).toContain('줄의 [수정]으로')
        expect(guide?.text).toContain('호스트가 [최종 확정]을 누르거나 12월 16일 (수) 20:30에')
    })

    it('기록 마무리 — 기한이 지났으면 스코어가 없어도 곧 잠긴다고 말하고, 버튼은 스코어가 있는 호스트에게만', () => {
        const after = new Date('2026-12-16T11:30:00Z')
        expect(confirmGuide(match, { hasScore: false, isHost: true }, after)).toMatchObject({ overdue: true, canConfirm: false })
        expect(confirmGuide(match, { hasScore: true, isHost: true }, after)).toMatchObject({ overdue: true, canConfirm: true })
        expect(confirmGuide(match, { hasScore: true, isHost: false }, after)?.text).toContain('30분 안에 확정')
    })
})

describe('showsClosedChip — 「모집 마감」 칩(12-24)', () => {
    const base = { playedAt: '2026-12-24', playedTime: '10:00', confirmedAt: undefined, closedAt: undefined, capacity: 4 }
    const before = new Date('2026-12-24T00:00:00Z') // KST 09:00
    const after = new Date('2026-12-24T02:00:00Z') // KST 11:00 — 시작 뒤
    it('공개 매칭은 경기가 시작하면 칩이 선다([참가 신청] 자리와 같은 판정)', () => {
        expect(showsClosedChip({ ...base, isListed: true }, before, 2)).toBe(false)
        expect(showsClosedChip({ ...base, isListed: true }, after, 2)).toBe(true)
    })
    it('비공개는 시작 시각을 보지 않는다 — 호스트 마감 · 정원만', () => {
        expect(showsClosedChip({ ...base, isListed: false }, after, 2)).toBe(false)
        expect(showsClosedChip({ ...base, isListed: false }, after, 4)).toBe(true)
        expect(showsClosedChip({ ...base, isListed: false, closedAt: '2026-12-23T00:00:00Z' }, before, 2)).toBe(true)
    })
    it('확정된 매칭에는 달지 않는다(「확정됨」이 말한다)', () => {
        expect(showsClosedChip({ ...base, isListed: true, confirmedAt: '2026-12-24T05:00:00Z' }, after, 4)).toBe(false)
    })
    it('「클럽 회원만」 매칭(0152)은 신청이 없어 시작 시각을 보지 않는다 — 호스트 마감 · 정원만', () => {
        const club = { ...base, isListed: true, clubOnly: true }
        expect(showsClosedChip(club, after, 2)).toBe(false)
        expect(showsClosedChip(club, after, 4)).toBe(true)
        expect(showsClosedChip({ ...club, closedAt: '2026-12-23T00:00:00Z' }, before, 2)).toBe(true)
        // 꼬리표만 단 「전체 공개」 매칭은 보통 공개 매칭이다
        expect(showsClosedChip({ ...base, isListed: true, clubOnly: undefined }, after, 2)).toBe(true)
    })
})
