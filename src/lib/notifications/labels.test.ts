import { describe, expect, it } from 'vitest'

import { clubHref } from '@/lib/clubs/club'
import { NOTIFICATION_TYPES, type NotificationPayload } from '@/types'

import { NOTIFICATION_LABEL, notificationHref, notificationLabel, notificationTitleLine } from './labels'

const SNAPSHOT: NotificationPayload = {
    playedAt: '2026-12-05', playedTime: '10:00', durationMinutes: 120, matchType: 'men_doubles',
    courtName: '올림픽공원 3번', hostName: '호스트', actorName: '김철수',
}

// 노출 문구에서 물러난 어휘 — 사라진 흐름(확인·이의·수락)과 옛 이름(방·방장·강퇴)을 다시 말하지 않는다.
// '승인'은 0099에서 돌아왔다(공개 매칭 참가 신청을 호스트가 승인한다 — 오너 결정). 내보낼 때는 '강퇴'가 아니라 '내보내기'.
// '클럽'은 0151에서 돌아왔다(P8 최소 클럽 — 오너 결정 12-24). 클럽의 우두머리는 '방장'이 아니라 '클럽장'이다.
const RETIRED_WORDS = ['방장', '강퇴', '이의', '수락', '대진표', '룸']

describe('NOTIFICATION_LABEL', () => {
    it('모든 타입에 제목·본문이 있다', () => {
        for (const type of NOTIFICATION_TYPES) {
            const label = NOTIFICATION_LABEL[type](SNAPSHOT)
            expect(label.title.length, type).toBeGreaterThan(0)
            expect(label.body.length, type).toBeGreaterThan(0)
        }
    })

    it('물러난 어휘를 쓰지 않는다', () => {
        for (const type of NOTIFICATION_TYPES) {
            for (const payload of [SNAPSHOT, { ...SNAPSHOT, auto: true }]) {
                const { title, body } = NOTIFICATION_LABEL[type](payload)
                for (const word of RETIRED_WORDS) {
                    expect(title, `${type}.title`).not.toContain(word)
                    expect(body, `${type}.body`).not.toContain(word)
                }
            }
        }
    })

    it('행위자 이름이 없어도(탈퇴·시스템) 문장이 선다', () => {
        expect(notificationLabel({ type: 'game_recorded', payload: {} }).body).toContain('참가자님이')
        expect(notificationLabel({ type: 'match_confirmed', payload: { auto: true } }).body).toContain('자동')
    })

    it('비회원이 명단에 오른 것도 「새 참가자」다(0108) — 타입을 늘리지 않고 payload로 가른다', () => {
        const body = (payload: NotificationPayload) => notificationLabel({ type: 'match_joined', payload }).body
        expect(body({ actorName: '여자02' })).toBe('여자02님이 매칭에 참가했어요.')
        expect(body({ actorName: '여자02', guestName: '김손님' })).toBe('여자02님이 비회원 「김손님」님을 참가자로 추가했어요.')
        expect(body({ guestName: '김손님', viaLink: true })).toBe('비회원 「김손님」님이 초대 링크로 참가했어요.')
        expect(notificationLabel({ type: 'match_left', payload: { guestName: '김손님' } }).body).toBe('비회원 「김손님」님이 참가를 취소했어요.')
    })

    it('비회원 자리를 이어받은 회원(0132 승계) — 호스트가 **어느 자리**인지 본다', () => {
        const label = notificationLabel({ type: 'match_joined', payload: { actorName: '남자01', claimedGuest: '게스트A' } })
        expect(label.title).toBe('새 참가자')
        expect(label.body).toBe('남자01님이 비회원 「게스트A」 자리를 이어받았어요. 그 이름의 대진·스코어가 이 회원의 기록이 돼요.')
        // 승계가 아니면 지금까지의 한 줄 그대로
        expect(notificationLabel({ type: 'match_joined', payload: { actorName: '남자01' } }).body).toBe('남자01님이 매칭에 참가했어요.')
    })

    it('경기 종료(0135·0137) — 스코어가 있으면 자동 확정 시각, 없으면 기록을 부탁한다', () => {
        // 12-05(토) 10:00 + 120분 = 12:00 종료 → 12-06(일) 12:00
        const label = notificationLabel({ type: 'match_ended', payload: { ...SNAPSHOT, hasScores: true } })
        expect(label.title).toBe('경기 종료')
        expect(label.body).toBe('12월 6일 (일) 12:00에 자동으로 최종 확정돼요. 그 뒤에는 누구도 스코어를 고칠 수 없으니 지금 확인해 주세요.')
        // 스코어를 아무도 안 넣었다 — 자동 확정도 되지 않으니 입력을 부탁한다(0137)
        expect(notificationLabel({ type: 'match_ended', payload: { ...SNAPSHOT, hasScores: false } })).toEqual({
            title: '경기 종료',
            body: '경기가 끝났어요. 오늘 경기 기록을 입력해 주세요.',
        })
        // 스냅샷이 없어도 문장이 선다
        expect(notificationLabel({ type: 'match_ended', payload: {} }).body).toContain('경기가 끝나고 24시간 뒤 자동으로 최종 확정돼요')
    })

    it('매칭 변경의 옛 행(0135 — `before` 없음)은 무엇이 바뀌었는지만 말한다(바뀐 값은 매칭 한 줄)', () => {
        const body = (changed?: ('when' | 'court' | 'fee')[]) => notificationLabel({ type: 'match_updated', payload: { actorName: '남자02', changed } }).body
        expect(body(['when'])).toBe('남자02님이 매칭의 일시를 바꿨어요. 바뀐 내용을 확인해 주세요.')
        expect(body(['court'])).toBe('남자02님이 매칭의 코트를 바꿨어요. 바뀐 내용을 확인해 주세요.')
        expect(body(['when', 'court'])).toBe('남자02님이 매칭의 일시 · 코트를 바꿨어요. 바뀐 내용을 확인해 주세요.')
        expect(body()).toBe('남자02님이 매칭의 일정을 바꿨어요. 바뀐 내용을 확인해 주세요.')
    })

    it('매칭 변경(0165) — 문장 아래에 바뀐 항목마다 「전 → 후」 한 줄', () => {
        const label = notificationLabel({
            type: 'match_updated',
            payload: {
                ...SNAPSHOT, actorName: '남자02', changed: ['when', 'fee'], courtFee: 48000,
                before: { playedAt: '2026-11-25', playedTime: '19:00', durationMinutes: 120, courtFee: 40000 },
            },
        })
        expect(label.title).toBe('매칭 변경')
        const [head, ...lines] = label.body.split('\n')
        expect(head).toBe('남자02님이 매칭의 일시 · 코트비를 바꿨어요.')
        expect(lines).toHaveLength(2)
        expect(lines[0]).toMatch(/^일시 11\.25 \(수\) 19:00~21:00 → /)
        expect(lines[1]).toBe('코트비 40,000원 → 48,000원')
    })
})

describe('링크와 매칭 한 줄', () => {
    it('매칭이 있으면 그 매칭, 없으면 내 경기', () => {
        expect(notificationHref({ matchId: 'm1' })).toBe('/matches/m1')
        expect(notificationHref({ matchId: null })).toBe('/games')
    })

    it('글·쪽지 알림은 매칭이 없다 — 글은 payload.postId의 댓글 자리, 쪽지는 보낸 사람과의 대화', () => {
        expect(notificationHref({ matchId: null, type: 'post_commented', payload: { postId: 'p1' } })).toBe('/community/p1#comments')
        expect(notificationHref({ matchId: null, type: 'post_commented', payload: {} })).toBe('/community')
        expect(notificationHref({ matchId: null, type: 'post_commented', payload: { postId: 'p1', reply: true, commentId: 'c9' } })).toBe('/community/p1?c=1000#comment-c9')
        expect(NOTIFICATION_LABEL.post_commented({ reply: true, actorName: '공치는곰' }).title).toBe('내 댓글에 새 답글')
        expect(notificationHref({ matchId: null, type: 'message_received', payload: {}, actorUserId: 'u2' })).toBe('/messages/u2')
        expect(notificationHref({ matchId: null, type: 'message_received', payload: {}, actorUserId: null })).toBe('/messages')
        // 친구(0144) — 요청은 받은 요청 탭으로, 수락은 그 사람의 통계로
        expect(notificationHref({ matchId: null, type: 'friend_requested', payload: {}, actorUserId: 'u2' })).toBe('/profile/friends?tab=received')
        expect(notificationHref({ matchId: null, type: 'friend_accepted', payload: {}, actorUserId: 'u2' })).toBe('/profile/u2')
        expect(notificationHref({ matchId: null, type: 'friend_accepted', payload: {}, actorUserId: null })).toBe('/profile/friends')
        expect(notificationTitleLine({ postTitle: '토요일 대타 구해요' })).toBe('토요일 대타 구해요')
    })

    it('클럽 알림(0151) — 신청은 회원 탭으로 · 자격은 클럽으로 · 공지는 그 글로 · 매칭은 그 매칭으로', () => {
        const at = (type: 'club_applied' | 'club_role' | 'club_notice' | 'club_match', payload: NotificationPayload, matchId: string | null = null) =>
            notificationHref({ matchId, type, payload, actorUserId: 'u2' })
        expect(at('club_applied', { clubId: 'c1' })).toBe(clubHref('c1', 'members'))
        expect(at('club_role', { clubId: 'c1', role: 'member' })).toBe('/clubs/c1')
        expect(at('club_notice', { clubId: 'c1', postId: 'p1' })).toBe('/community/p1')
        expect(at('club_match', { clubId: 'c1' }, 'm1')).toBe('/matches/m1')
        // 글 · 매칭이 지워졌으면 클럽으로, 클럽도 모르면 클럽 목록으로 — 「내 경기」로 떨어지지 않는다
        expect(at('club_notice', { clubId: 'c1' })).toBe('/clubs/c1')
        expect(at('club_match', { clubId: 'c1' })).toBe('/clubs/c1')
        for (const type of ['club_applied', 'club_role', 'club_notice', 'club_match'] as const) expect(at(type, {}), type).toBe('/clubs')
    })

    it('클럽 자격 알림은 사건 셋을 payload.role로 가른다 — 이어받은 클럽장에게는 누가 나갔는지 말하지 않는다', () => {
        const label = (payload: NotificationPayload) => notificationLabel({ type: 'club_role', payload })
        expect(label({ clubName: '주말 테니스', role: 'member', actorName: '클럽지기' })).toEqual({ title: '클럽 가입 승인', body: '「주말 테니스」 가입이 승인됐어요. 이제 클럽 회원이에요.' })
        expect(label({ clubName: '주말 테니스', role: 'officer', actorName: '클럽지기' }).body).toContain('클럽지기님이 「주말 테니스」의 운영진으로 지정했어요.')
        expect(label({ clubName: '주말 테니스', role: 'owner', actorName: '클럽지기' }).body).toContain('클럽지기님이 「주말 테니스」의 클럽장을 넘겼어요.')
        const inherited = label({ clubName: '주말 테니스', role: 'owner' })
        expect(inherited.title).toBe('클럽장이 됐어요')
        expect(inherited.body).toContain('「주말 테니스」의 클럽장을 이어받았어요.')
        expect(inherited.body).not.toContain('님이')
        // 이름 스냅샷이 없어도 문장이 선다
        expect(notificationLabel({ type: 'club_applied', payload: { actorName: '공치는곰' } }).body).toBe('공치는곰님이 클럽 가입을 신청했어요. 클럽 화면에서 승인하거나 거절해 주세요.')
        expect(notificationTitleLine({ clubName: '주말 테니스', postTitle: '12월 정모 안내' })).toBe('12월 정모 안내')
    })

    it('스냅샷이 있으면 일시 · 코트 · 종목 한 줄, 없으면 null', () => {
        expect(notificationTitleLine(SNAPSHOT)).toContain('10:00~12:00')
        expect(notificationTitleLine({})).toBeNull()
    })
})
