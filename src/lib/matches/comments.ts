/**
 * 매칭 댓글(0119) — 참가 회원끼리 말하는 창구. 실시간이 아니다(화면을 그릴 때 읽는다).
 * 댓글은 둘: 사람이 쓴 글(`user`)과 **자동 댓글**(`system` — 정산 사건이 한 줄씩 남긴다).
 * 자동 댓글의 문구는 DB에 넣지 않고 여기서 event·payload로 만든다(알림과 같은 이유 — 어휘가 바뀌어도 쌓인 행이 낡지 않는다).
 */
import { CircleCheck, Undo2, Wallet } from 'lucide-react'

import type { EventVisual } from '@/lib/design/event-visual'
import { formatRelativeTime } from '@/lib/format'
import { editStamp } from '@/lib/games/history'
import { formatWon } from '@/lib/matches/fee'
import { matchEndAt } from '@/lib/matches/when'
import { withHonorific } from '@/lib/profile/nickname'
import type { TennisMatch } from '@/types'

export const COMMENT_MAX = 500
/** 처음 그리는 댓글 수 — [이전 댓글 더 보기]가 이만큼씩 늘린다(`?c=`) */
export const COMMENTS_PAGE = 30
/** 매칭이 끝나고 이만큼 지나면 댓글이 닫힌다(읽기만) — DB `add_match_comment`의 거울 */
export const COMMENTS_OPEN_DAYS = 30

export type CommentAuthor = { id: string; name: string; nickname: string; profileImage?: string; deleted: boolean }

export type MatchComment = {
    id: string
    kind: 'user' | 'system'
    /** 사람이 쓴 글 — 자동 댓글은 없다 */
    body?: string
    event?: string
    payload: SystemCommentPayload
    /** 탈퇴로 행이 정리된 경우는 없다(익명화되어 남는다) — null은 자동 댓글의 행위자가 없을 때뿐 */
    author: CommentAuthor | null
    createdAt: string
}

/** 자동 댓글의 스냅샷 — 전부 선택. `actorName`은 DB가 채운다 */
export type SystemCommentPayload = { actorName?: string; name?: string; amount?: number }

/** 틀리면 이유, 맞으면 null */
export function validateComment(value: string): string | null {
    const v = value.trim()
    if (v.length === 0) return '댓글을 적어 주세요.'
    if (v.length > COMMENT_MAX) return `댓글은 ${COMMENT_MAX}자까지 적을 수 있습니다.`
    return null
}

export function commentsClosed(m: Pick<TennisMatch, 'playedAt' | 'playedTime' | 'durationMinutes'>, now: Date = new Date()): boolean {
    return matchEndAt(m).getTime() + COMMENTS_OPEN_DAYS * 86_400_000 < now.getTime()
}

/** 댓글의 시각 — 하루 안은 「3시간 전」, 그 뒤는 「12.10 14:05」(며칠 전인지보다 언제인지가 읽힌다) */
export function commentStamp(iso: string, now: Date = new Date()): string {
    return now.getTime() - new Date(iso).getTime() < 86_400_000 ? formatRelativeTime(iso) : editStamp(iso)
}

const amountOf = (p: SystemCommentPayload) => (typeof p.amount === 'number' ? formatWon(p.amount) : null)

/** 자동 댓글 한 줄 — 모르는 사건(배포 순서가 어긋난 순간)은 빈 글이라 줄을 그리지 않는다 */
export function systemCommentText(event: string | undefined, p: SystemCommentPayload): string {
    const who = withHonorific(p.actorName ?? '호스트') // 「님」까지 — 이름이 이미 「님」으로 끝나면 더 붙이지 않는다
    const amount = amountOf(p)
    switch (event) {
        case 'settlement_started': return amount ? `${who}이 정산을 시작했습니다 · 1인당 ${amount}` : `${who}이 정산을 시작했습니다`
        case 'settlement_amount_changed': return amount ? `1인당 금액이 ${amount}으로 바뀌었습니다` : '1인당 금액이 바뀌었습니다'
        case 'settlement_closed': return `${who}이 정산을 마감했습니다`
        case 'payment_paid': return p.name ? `${withHonorific(p.name)} 정산 완료` : ''
        case 'payment_unpaid': return p.name ? `${withHonorific(p.name)} 정산 완료 취소` : ''
        default: return ''
    }
}

/** 자동 댓글이 말하는 사건 전부 — `systemCommentText`·`systemCommentVisual`의 갈래와 같다(테스트가 지킨다) */
export const SYSTEM_COMMENT_EVENTS = ['settlement_started', 'settlement_amount_changed', 'settlement_closed', 'payment_paid', 'payment_unpaid'] as const

// 정산 사건의 그림(docs/design-system.md §6.4) — 알림의 정산 그림도 이 표를 읽는다(`lib/notifications/visuals.ts`).
// 색은 그 일 뒤에 참가자 표에 서는 칩을 따른다: 「미정산」이 되는 일 = 주의(노랑), 「정산 완료」 = 완료(민트).
const SETTLEMENT_ASK: EventVisual = { icon: Wallet, tone: 'attention' }
const SETTLEMENT_CLOSED: EventVisual = { icon: Wallet, tone: 'neutral' }
const PAYMENT_PAID: EventVisual = { icon: CircleCheck, tone: 'done' }
const PAYMENT_UNPAID: EventVisual = { icon: Undo2, tone: 'attention' }

/** 자동 댓글 앞의 사건 아이콘 — 모르는 사건은 null(줄을 그리지 않는다) */
export function systemCommentVisual(event: string | undefined): EventVisual | null {
    switch (event) {
        case 'settlement_started':
        case 'settlement_amount_changed': return SETTLEMENT_ASK
        case 'settlement_closed': return SETTLEMENT_CLOSED
        case 'payment_paid': return PAYMENT_PAID
        case 'payment_unpaid': return PAYMENT_UNPAID
        default: return null
    }
}
