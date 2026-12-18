import { describe, expect, it } from 'vitest'

import {
    INVITE_SHARE_STATE_LABEL, inviteShareDescription, inviteShareLines, inviteShareMetadata, inviteShareState, inviteShareTitle,
    inviteTitleBlock,
} from './invite-share'
import type { InviteView } from './invite'
import type { TennisMatch } from '@/types'

const MATCH: TennisMatch = {
    id: 'm1', hostId: 'u-host', title: '일요일 아침 혼복', matchType: 'mixed_doubles',
    playedAt: '2026-12-19', playedTime: '14:00', durationMinutes: 120,
    courtName: '서남물재생센터', courtNo: '12', capacity: 4, isListed: true, createdAt: '2026-12-18T00:00:00Z',
}

const view = (patch: Partial<TennisMatch> = {}, headcount = 3): Pick<InviteView, 'match' | 'roster'> => ({
    match: { ...MATCH, ...patch },
    roster: Array.from({ length: headcount }, (_, i) => ({ key: `k${i}`, name: `사람${i}`, kind: 'member' as const, deleted: false })),
})

describe('초대 링크의 공유 미리보기(OG, 12-18)', () => {
    it('제목 = 방 제목 + 무엇인지 — 방 제목이 없는 예전 매칭은 종목으로 부른다', () => {
        expect(inviteShareTitle(view())).toBe('일요일 아침 혼복 · 테니스 매칭 초대')
        expect(inviteShareTitle({ match: { ...MATCH, title: undefined } })).toBe('혼복 매칭 · 테니스 매칭 초대')
    })

    it('설명 = 일시 · 코트 · 종목 인원/정원 — 카톡 카드 한 줄로 읽힌다', () => {
        expect(inviteShareDescription(view())).toBe('12월 19일 (토) 14:00~16:00 · 서남물재생센터 · 12번 코트 · 혼복 3/4명')
        // 모집이 닫혔거나 확정됐으면 그 말을 덧붙인다(아직 받는지가 먼저 궁금하다)
        expect(inviteShareDescription(view({ closedAt: '2026-12-19T00:00:00Z' }))).toContain('모집 마감')
        expect(inviteShareDescription(view({ confirmedAt: '2026-12-21T00:00:00Z' }))).toContain('확정됨')
    })

    it('비밀번호·회원 실명·연락처는 싣지 않는다 — 로그인하지 않은 사람의 메신저에 남는 글자다', () => {
        const text = [inviteShareTitle(view()), inviteShareDescription(view()), ...Object.values(inviteShareLines(view())), inviteTitleBlock('일요일 아침 혼복').lines.join(' ')].join(' ')
        expect(text).not.toMatch(/비밀번호|010-|@/)
    })

    it('상태는 화면과 같은 말 셋 — 확정 → 모집 마감(모집 마감·정원 참) → 모집 중', () => {
        expect(inviteShareState(view())).toBe('recruiting')
        expect(inviteShareState(view({ closedAt: '2026-12-19T00:00:00Z' }))).toBe('closed')
        expect(inviteShareState(view({}, 4))).toBe('closed')
        expect(inviteShareState(view({ confirmedAt: '2026-12-21T00:00:00Z', closedAt: '2026-12-19T00:00:00Z' }))).toBe('confirmed')
        expect(INVITE_SHARE_STATE_LABEL.closed).toBe('모집 마감')
    })

    it('이미지의 줄 — 코트를 안 적었으면 「장소 미정」, 시각을 모르면 날짜만', () => {
        expect(inviteShareLines(view())).toEqual({ when: '12월 19일 (토) 14:00~16:00', place: '서남물재생센터 · 12번 코트', meta: '혼복 · 3/4명' })
        expect(inviteShareLines(view({ courtName: undefined, courtNo: undefined, playedTime: undefined })))
            .toEqual({ when: '12월 19일 (토)', place: '장소 미정', meta: '혼복 · 3/4명' })
    })

    it('긴 방 제목은 두 줄로 가르고, 넘치면 「…」 — 1200px 폭에서 글자가 잘리지 않게', () => {
        const short = inviteTitleBlock('남복 모집')
        expect(short.lines).toEqual(['남복 모집'])
        expect(short.fontSize).toBe(72)
        const middle = inviteTitleBlock('NTRP 3.0 이상 남자분 두 분 모집합니다')
        expect(middle.fontSize).toBe(62)
        expect(middle.lines).toHaveLength(2)
        const long = inviteTitleBlock(`${'가나다라마바사아자차카타파하'.repeat(3)}히`)
        expect(long.fontSize).toBe(54)
        expect(long.lines).toHaveLength(2)
        expect(long.lines.join('')).toContain('…')
        for (const line of long.lines) expect(line.length).toBeLessThanOrEqual(19)
        // 낱말 경계에서 자른다 — 띄어 쓴 제목이 낱말 가운데서 끊기지 않는다
        expect(inviteTitleBlock('가나다라마바사아자차카타파하 거너더러머버서어저처').lines).toEqual(['가나다라마바사아자차카타파하', '거너더러머버서어저처'])
    })

    it('metadata — 열리는 링크는 매칭 요약, 열리지 않는 링크는 기본 카드. 둘 다 noindex', () => {
        const live = inviteShareMetadata(view() as InviteView)
        expect(live.robots).toEqual({ index: false, follow: false })
        expect(live.title).toBe('일요일 아침 혼복 · 초대')
        expect(live.openGraph).toMatchObject({ title: '일요일 아침 혼복 · 테니스 매칭 초대', description: expect.stringContaining('12월 19일 (토) 14:00~16:00') })
        // 이미지는 파일 컨벤션(`opengraph-image.tsx`)이 채운다 — 여기서 적으면 그쪽을 덮어쓴다
        expect(live.openGraph).not.toHaveProperty('images')
        expect(live.twitter).toMatchObject({ card: 'summary_large_image', title: '일요일 아침 혼복 · 테니스 매칭 초대' })

        const dead = inviteShareMetadata(null)
        expect(dead.robots).toEqual({ index: false, follow: false })
        expect(dead.title).toBe('초대 링크')
        expect(dead.openGraph).toMatchObject({ title: 'ntrp.me 초대 링크' })
    })
})
