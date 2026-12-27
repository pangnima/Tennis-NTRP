import { CLUBS_PATH, clubHref } from '@/lib/clubs/club'
import { formatTally } from '@/lib/design/outcome'
import { FRIENDS_PATH, FRIENDS_RECEIVED_PATH } from '@/lib/friends/friend'
import { formatWon } from '@/lib/matches/fee'
import { DEFAULT_DURATION_MINUTES, formatDeadline, matchAutoConfirmAt, matchTitle } from '@/lib/matches/when'
import { matchChangeLines } from '@/lib/notifications/match-change'
import { withHonorific } from '@/lib/profile/nickname'
import { formatNtrp } from '@/lib/rating/display'
import { weeklyHref } from '@/lib/reports/weekly'
import type { Notification, NotificationPayload, NotificationType } from '@/types'

/**
 * 알림 문구·링크의 단일 출처. DB는 사건(type)과 스냅샷(payload)만 남기고 사람이 읽는 말은 여기서 만든다 —
 * 문구를 DB에 넣으면 어휘가 바뀔 때 이미 쌓인 행이 낡는다.
 *
 * 알림은 "일어난 일"이다 — 누가 나를 불렀다, 들어왔다, 나갔다, 내 경기가 기록·수정·삭제됐다, 매칭이 확정·삭제됐다.
 * 기다리는 단계는 공개 매칭의 참가 신청 하나뿐이다(0099, 오너 결정) — 신청·승인·거절·내보내기 알림이 그것이다.
 * 독촉 알림은 없다.
 */
export type NotificationLabel = { title: string; body: string }

/** 한 사람의 이름 + 「님」(「김철수님」) — 「님」은 `withHonorific` 한 곳에서 붙인다(이름이 이미 「님」으로 끝나면 더 붙이지 않는다) */
const who = (p: NotificationPayload, fallback = '참가자') => withHonorific(p.actorName ?? fallback)

/** 「경기 종료」의 확정 시각 — 스냅샷의 일시·길이에서 만든다(DB `match_auto_confirm_at`과 같은 식). 날짜가 없으면 null */
function endedDeadline(p: NotificationPayload): string | null {
    if (!p.playedAt) return null
    return formatDeadline(matchAutoConfirmAt({ playedAt: p.playedAt, playedTime: p.playedTime, durationMinutes: p.durationMinutes ?? DEFAULT_DURATION_MINUTES }))
}

const CHANGED_LABEL = { when: '일시', court: '코트', fee: '코트비' } as const

/** 클럽 이름 — 「주말 테니스」. 스냅샷에 이름이 없으면(옛 행) 그냥 「클럽」 */
const club = (p: NotificationPayload) => (p.clubName ? `「${p.clubName}」` : '클럽')

/**
 * 내 클럽 자격이 바뀌었다(0151) — 사건 셋을 payload.role로 가른다(타입을 늘리지 않는다).
 * 클럽장은 넘겨받았거나(보낸 사람이 있다) 이어받았다(앞의 클럽장이 나가 가장 오래된 운영진 · 회원이 잇는다 — 누가 나갔는지는 말하지 않는다).
 */
function clubRoleLabel(p: NotificationPayload): NotificationLabel {
    if (p.role === 'owner') {
        return {
            title: '클럽장이 됐어요',
            body: p.actorName
                ? `${who(p)}이 ${club(p)}의 클럽장을 넘겼어요. 이제 클럽 정보를 고치고 운영진을 정할 수 있어요.`
                : `${club(p)}의 클럽장을 이어받았어요. 이제 클럽 정보를 고치고 운영진을 정할 수 있어요.`,
        }
    }
    if (p.role === 'officer') {
        return { title: '운영진이 됐어요', body: `${who(p, '클럽장')}이 ${club(p)}의 운영진으로 지정했어요. 가입 신청을 승인하고 초대 링크를 건넬 수 있어요.` }
    }
    return { title: '클럽 가입 승인', body: `${club(p)} 가입이 승인됐어요. 이제 클럽 회원이에요.` }
}

export const NOTIFICATION_LABEL: Record<NotificationType, (p: NotificationPayload) => NotificationLabel> = {
    match_added: (p) => ({ title: '매칭에 초대됐어요', body: `${who(p, '호스트')}이 매칭에 추가했어요. 원하지 않으면 매칭에서 나갈 수 있어요.` }),
    // 비회원이 명단에 올랐을 때도 같은 사건이다(0108) — 타입을 늘리지 않고 payload.guestName으로 가른다.
    // 회원이 비회원 자리를 이어받은 것도 같다(0132 승계, payload.claimedGuest) — 인원은 그대로고 명단의 그 이름이 회원이 된다.
    // 호스트가 「누가 어느 자리를 가져갔나」를 여기서 본다(이름 열쇠는 비밀이 아니라 호스트가 안전판이다)
    match_joined: (p) => ({
        title: '새 참가자',
        body: p.claimedGuest
            ? `${who(p, '회원')}이 비회원 「${p.claimedGuest}」 자리를 이어받았어요. 그 이름의 대진·스코어가 이 회원의 기록이 돼요.`
            : !p.guestName
                ? `${who(p)}이 매칭에 참가했어요.`
                : p.viaLink || !p.actorName
                    ? `비회원 「${p.guestName}」님이 초대 링크로 참가했어요.`
                    : `${withHonorific(p.actorName)}이 비회원 「${p.guestName}」님을 참가자로 추가했어요.`,
    }),
    // 초대 링크로 등록한 비회원의 본인 취소(0109)도 같은 사건
    match_left: (p) => ({ title: '참가자 나감', body: p.guestName ? `비회원 「${p.guestName}」님이 참가를 취소했어요.` : `${who(p)}이 매칭에서 나갔어요.` }),
    match_confirmed: (p) => ({
        title: '매칭 확정',
        body: p.auto
            ? '경기가 끝나고 24시간이 지나 매칭이 자동으로 확정됐어요. 기록은 더 이상 수정되지 않아요.'
            : `${who(p, '호스트')}이 매칭을 최종 확정했어요. 기록은 더 이상 수정되지 않아요.`,
    }),
    match_deleted: (p) => ({ title: '매칭 삭제', body: `${who(p, '호스트')}이 매칭을 삭제했어요.` }),
    match_applied: (p) => ({ title: '참가 신청', body: `${who(p, '회원')}이 매칭 참가를 신청했어요. 매칭 화면에서 승인하거나 거절해 주세요.` }),
    match_approved: (p) => ({ title: '참가 확정', body: `${who(p, '호스트')}이 참가를 승인했어요. 이제 매칭 참가자예요.` }),
    // 신청이 취소된 이유(0101) — 호스트의 거절 · 모집 마감 · 비공개 전환. 타입을 늘리지 않고 payload.reason으로 가른다
    match_declined: (p) =>
        p.reason === 'closed'
            ? { title: '참가 신청 취소', body: `${who(p, '호스트')}이 모집을 마감해 참가 신청이 취소됐어요.` }
            : p.reason === 'private'
                ? { title: '참가 신청 취소', body: `${who(p, '호스트')}이 매칭을 비공개로 바꿔 참가 신청이 취소됐어요.` }
                : { title: '참가 신청 거절', body: `${who(p, '호스트')}이 이번 매칭 참가 신청을 받지 않았어요.` },
    match_removed: (p) => ({ title: '매칭에서 빠졌어요', body: `${who(p, '호스트')}이 매칭 명단에서 내보냈어요. 이미 기록된 경기는 그대로 남아요.` }),
    // 매칭마다 안 읽은 알림 1건(0119) — 댓글이 여럿 달려도 한 줄이다
    match_commented: (p) => ({ title: '새 댓글', body: `${who(p)}이 매칭에 댓글을 남겼어요.` }),
    // 정산(0121) — 사건 둘(시작·정산 완료)을 payload.event로 가른다. 독촉은 없다(시작을 한 번 알리고, 표시된 당사자에게만 결과를 알린다)
    match_settlement: (p) => {
        const amount = typeof p.amount === 'number' ? ` 1인당 ${formatWon(p.amount)}이에요.` : ''
        if (p.event === 'paid') return { title: '정산 완료', body: `${who(p, '호스트')}이 정산 완료로 표시했어요.` }
        return { title: '정산 시작', body: `${who(p, '호스트')}이 정산을 시작했어요.${amount} 매칭 화면에서 계좌를 복사할 수 있어요.` }
    },
    match_tomorrow: (p) => ({ title: '내일 매칭', body: p.playedTime ? `내일 ${p.playedTime} 매칭이 있어요.` : '내일 매칭이 있어요.' }),
    // 일정(0135 · 0165) — 무엇이 바뀌었는지 한 문장 + **바뀐 항목마다 「전 → 후」 한 줄**(`match-change.ts`). 받는 사람은 참가 회원과 신청 중인 회원.
    // `before`가 없는 옛 행은 문장만 말한다(바뀐 뒤의 일시 · 코트는 알림 줄의 매칭 한 줄이 말한다)
    match_updated: (p) => {
        const parts = (p.changed ?? []).map((c) => CHANGED_LABEL[c]).filter(Boolean)
        const head = `${who(p, '호스트')}이 매칭의 ${parts.length > 0 ? `${parts.join(' · ')}를` : '일정을'} 바꿨어요.`
        const lines = matchChangeLines(p)
        return { title: '매칭 변경', body: lines.length > 0 ? [head, ...lines].join('\n') : `${head} 바뀐 내용을 확인해 주세요.` }
    },
    // 경기 종료(0135) — 끝난 뒤 1시간이 지난 첫 점검에 한 번. 스코어가 아직 없으면 기록을 부탁하고(0137),
    // 있으면 자동 확정 시각(경기 종료 + 24시간, 0133)을 알린다. 스코어 없는 매칭은 자동 확정도 되지 않는다
    match_ended: (p) => {
        if (p.hasScores === false) return { title: '경기 종료', body: '경기가 끝났어요. 오늘 경기 기록을 입력해 주세요.' }
        const at = endedDeadline(p)
        return {
            title: '경기 종료',
            body: `${at ? `${at}에` : '경기가 끝나고 24시간 뒤'} 자동으로 최종 확정돼요. 그 뒤에는 누구도 스코어를 고칠 수 없으니 지금 확인해 주세요.`,
        }
    },
    game_recorded: (p) => ({ title: '경기가 기록됐어요', body: `${who(p)}이 함께 뛴 경기를 기록했어요. 스코어가 틀리면 직접 고칠 수 있어요.` }),
    game_updated: (p) => ({ title: '경기가 수정됐어요', body: `${who(p)}이 경기 기록을 고쳤어요. 확인해 주세요.` }),
    game_deleted: (p) => ({ title: '경기가 삭제됐어요', body: `${who(p)}이 경기 기록을 삭제했어요.` }),
    // 글마다 · 대화마다 안 읽은 알림 1건(0126·0127). 이름은 닉네임이다 — 게시판·쪽지는 함께 친 적 없는 사람도 닿는 자리
    // 답글도 같은 타입이다(0141) — 원댓글 쓴 사람에게는 `reply: true`가 실려 「내 댓글에 새 답글」로 읽힌다
    post_commented: (p) => p.reply
        ? { title: '내 댓글에 새 답글', body: `${who(p, '회원')}이 답글을 남겼어요.` }
        : { title: '내 글에 새 댓글', body: `${who(p, '회원')}이 댓글을 남겼어요.` },
    message_received: (p) => ({ title: '새 쪽지', body: `${who(p, '회원')}이 쪽지를 보냈어요.` }),
    // 주간 리포트(0139) — 월요일 아침, 지난주에 친 회원에게만. 이름은 싣지 않는다(파트너는 화면에서만 — 알림에 이름을 저장하지 않는다)
    weekly_report: (p) => {
        if (!p.games) return { title: '지난주 테니스 리포트', body: '지난주는 기록한 게임이 없어요.' }
        const tally = formatTally({ games: p.games, wins: p.wins ?? 0, losses: p.losses ?? 0, draws: p.draws ?? 0 })
        return { title: '지난주 테니스 리포트', body: `지난주 ${[tally, weeklyNtrpChange(p.ntrpDelta)].filter(Boolean).join(' · ')}` }
    },
    // 친구(0144) — 거절 · 취소 · 해제는 알리지 않는다. 물러난 어휘(「수락」 — 매칭 초대의 옛 단계)를 쓰지 않는다: 답하는 버튼은 [친구 맺기]다
    friend_requested: (p) => ({ title: '친구 요청', body: `${who(p, '회원')}이 친구 요청을 보냈어요. 친구를 맺으면 서로의 친구 목록에 올라가요.` }),
    friend_accepted: (p) => ({ title: '친구가 됐어요', body: `${who(p, '회원')}과 친구가 됐어요.` }),
    // 클럽(0151) — 거절 · 신청 취소 · 나가기 · 내보내기 · 운영진 해제 · 초대 링크 가입은 알리지 않는다(친구와 같은 결)
    club_applied: (p) => ({ title: '클럽 가입 신청', body: `${who(p, '회원')}이 ${club(p)} 가입을 신청했어요. 클럽 화면에서 승인하거나 거절해 주세요.` }),
    club_role: clubRoleLabel,
    // 공지의 제목 · 매칭의 일시는 알림 줄의 한 줄(스냅샷)이 말한다
    club_notice: (p) => ({ title: '클럽 새 공지', body: `${club(p)}에 새 공지가 올라왔어요.` }),
    club_match: (p) => ({ title: '클럽 새 매칭', body: `${who(p, '회원')}이 ${club(p)}의 매칭을 열었어요.` }),
}

/** 「NTRP +0.04」 · 「NTRP -0.03」 — 둘째 자리에서 0이면 「NTRP 변동 없음」, 값이 없으면 말하지 않는다 */
export function weeklyNtrpChange(delta: number | null | undefined): string | null {
    if (delta == null) return null
    const shown = formatNtrp(Math.abs(delta), 2)
    if (shown === formatNtrp(0, 2)) return 'NTRP 변동 없음'
    return `NTRP ${delta > 0 ? '+' : '-'}${shown}`
}

export function notificationLabel(n: Pick<Notification, 'type' | 'payload'>): NotificationLabel {
    // 모르는 타입(배포 순서가 어긋난 순간의 새 타입)은 화면을 깨지 않고 빈 문구로 둔다
    return NOTIFICATION_LABEL[n.type]?.(n.payload) ?? { title: '알림', body: '' }
}

/** 매칭 한 줄(12.05(토) 10:00~12:00 · 코트 · 남복) — 스냅샷에 날짜·종목이 있을 때만. 글 알림은 그 글의 제목 */
export function notificationTitleLine(p: NotificationPayload): string | null {
    if (p.postTitle) return p.postTitle
    if (!p.playedAt || !p.matchType) return null
    return matchTitle({
        playedAt: p.playedAt,
        playedTime: p.playedTime,
        durationMinutes: p.durationMinutes ?? 0,
        courtName: p.courtName,
        matchType: p.matchType,
    })
}

/** 글 화면의 `?c=` 상한(`community/[id]/page.tsx`) — 댓글을 모두 펼쳐 연다 */
const ALL_COMMENTS = 1000

/**
 * 눌렀을 때 갈 곳 — 매칭이 있으면 그 매칭(댓글·정산 알림은 그 자리), 없으면(직접 기록·삭제된 매칭) 내 경기.
 * 글·쪽지 알림은 매칭이 없다 — 글은 `payload.postId`, 쪽지는 보낸 사람(`actorUserId`)과의 대화로 간다.
 */
export function notificationHref(n: Pick<Notification, 'matchId'> & Partial<Pick<Notification, 'type' | 'payload' | 'actorUserId'>>): string {
    if (n.type === 'post_commented') {
        if (!n.payload?.postId) return '/community'
        // 답글 알림은 그 답글 자리로(0141). 답글은 **오래된 원댓글 아래**에도 달린다 — 글은 최근 묶음 30개만 그리므로 댓글을 모두 펼쳐(`?c=`)
        // 연다. 펼치지 않으면 눌러도 그 답글이 화면에 없었다(12-24)
        if (n.payload.reply && n.payload.commentId) return `/community/${n.payload.postId}?c=${ALL_COMMENTS}#comment-${n.payload.commentId}`
        return `/community/${n.payload.postId}#comments`
    }
    if (n.type === 'message_received') return n.actorUserId ? `/messages/${n.actorUserId}` : '/messages'
    // 주간 리포트는 그 알림이 말한 주로(옛 알림을 눌러도 그 주가 열린다)
    if (n.type === 'weekly_report') return weeklyHref(n.payload?.weekStart)
    // 친구(0144) — 요청은 받은 요청 목록으로, 수락은 그 사람의 통계로
    if (n.type === 'friend_requested') return FRIENDS_RECEIVED_PATH
    if (n.type === 'friend_accepted') return n.actorUserId ? `/profile/${n.actorUserId}` : FRIENDS_PATH
    // 클럽(0151) — 신청 · 자격은 그 클럽으로, 공지는 그 글로, 매칭은 그 매칭으로. 글 · 매칭이 지워졌으면 클럽으로 간다
    // (기본값이 「내 경기」라 갈래를 빠뜨리면 조용히 엉뚱한 곳으로 간다)
    if (n.type === 'club_applied' || n.type === 'club_role' || n.type === 'club_notice' || n.type === 'club_match') {
        if (n.type === 'club_notice' && n.payload?.postId) return `/community/${n.payload.postId}`
        if (n.type === 'club_match' && n.matchId) return `/matches/${n.matchId}`
        if (!n.payload?.clubId) return CLUBS_PATH
        return clubHref(n.payload.clubId, n.type === 'club_applied' ? 'members' : undefined)
    }
    if (!n.matchId) return '/games'
    // 댓글 알림은 댓글 자리로 — 매칭 화면은 길다(명단·보드 아래)
    if (n.type === 'match_commented') return `/matches/${n.matchId}#comments`
    return n.type === 'match_settlement' ? `/matches/${n.matchId}#settlement` : `/matches/${n.matchId}`
}
