/**
 * 초대 링크로 읽는 매칭(0108) — `get_invited_match(token)`의 jsonb를 화면이 쓰는 모양으로 바꾼다(순수, vitest).
 *
 * 로그인하지 않은 사람에게 가는 값이라 DB가 **이름·성별·구분과 대진·스코어만** 싣는다(user id·사진·닉네임·NTRP 없음).
 * 회원을 가르는 `key`는 매칭별 해시다 — 게임 보드가 "같은 사람"을 알아보는 데만 쓴다. 그래서 보드에 넘기는 `Game`의
 * `userId` 자리에 이 key를 넣는다(진짜 회원 id가 아니다 — 읽기 전용 보드는 이름만 그린다).
 */
import type { PoolPlayer } from '@/lib/games/board'
import { mapMatchRow, mapSets } from '@/lib/games/map'
import { formatDeadline, matchAutoConfirmAt } from '@/lib/matches/when'
import { maskName } from '@/lib/profile/mask-name'
import { RESERVED_WITHDRAWN_NAME } from '@/lib/profile/nickname'
import type { Game, GamePlayer, TennisMatch } from '@/types'
import type { Database } from '@/types/supabase'

type MatchRow = Database['public']['Tables']['matches']['Row']

export type InviteKind = 'host' | 'member' | 'guest'
export type InviteRosterEntry = { key: string; name: string; gender?: 'male' | 'female'; kind: InviteKind; deleted: boolean }

/**
 * 이 화면을 보는 비회원(0109) — 계정이 없어 **기기가 기억한다**(쿠키). 두 단계다:
 *   · `owner: true`  = 이 기기에서 등록했다(쿠키에 비회원 id, DB가 확인) → 강조 + [참가 취소]
 *   · `owner: false` = 다른 기기에서 명단의 내 이름을 골랐다(쿠키에 이름뿐) → 강조만. 이름은 비밀이 아니라 아무것도 바꿀 수 없다
 */
export type InviteMe = { key: string; name: string; owner: boolean }

const cookieSuffix = (token: string) => token.replace(/[^0-9A-Za-z]/g, '').slice(0, 16)
/** 등록한 기기의 쿠키(값 = 비회원 id) · 이름을 고른 기기의 쿠키(값 = 이름). 매칭(토큰)마다 따로 */
export const inviteGuestCookie = (token: string) => `invite_guest_${cookieSuffix(token)}`
export const inviteMeCookie = (token: string) => `invite_me_${cookieSuffix(token)}`
/** 30일 — 링크로 보기가 매칭 종료 7일 뒤 닫히므로 넉넉하다 */
export const INVITE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30
/** 초대 쿠키 둘의 옵션 — 서버 액션(이름 고르기·비회원 등록)과 전용 링크의 착지 라우트가 같은 값을 쓴다 */
export const inviteCookieOptions = () => ({
    httpOnly: true, sameSite: 'lax' as const, path: '/', maxAge: INVITE_COOKIE_MAX_AGE, secure: process.env.NODE_ENV === 'production',
})

/** 가입·로그인을 마치고 매칭으로 돌아왔을 때의 한 줄 — 승계가 끝났다는 표시(0130, 주소의 `?notice=`) */
export const GUEST_CLAIMED_NOTICE = 'guest-claimed'

/**
 * 이 기기에서 등록한 비회원의 열쇠(쿠키 값)가 우리가 발급한 모양인가 — DB가 준 uuid만 인정한다.
 * 승계(0130)는 이 값을 그대로 RPC에 넘기므로, 주소나 손으로 넣은 값이 섞이지 않게 여기서 한 번 본다.
 * 열쇠는 하나 더 있다(0131) — 이 기기에서 고른 이름(`invite_me` 쿠키). 그쪽은 DB가 명단의 이름과 맞춰 본다.
 */
export const isGuestKey = (value?: string): value is string =>
    !!value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)

/** 가입·로그인 직전에 보이는 한 줄 — **어떤 비회원 기록**이 내 계정으로 오는지 이름으로 말한다(0130) */
export const guestClaimCopy = (name: string): string => `「${name}」 이름으로 남긴 대진·스코어가 내 계정으로 이어집니다.`
/**
 * 승계의 기한 — 가져오기를 권하는 자리마다 함께 적는다(0132·0133). 기한은 **자동 확정 시각(경기 종료 + 24시간)**이고
 * 스코어를 고쳐도 늦춰지지 않아, 규칙이 아니라 시각으로 말한다. 호스트가 먼저 확정하면 그때 닫힌다.
 */
export const claimDeadlineText = (match: Pick<TennisMatch, 'playedAt' | 'playedTime' | 'durationMinutes'>): string =>
    `${formatDeadline(matchAutoConfirmAt(match))}까지만 가져올 수 있습니다(경기 종료 24시간 뒤). 호스트가 먼저 최종 확정하면 그때 닫힙니다.`
/** 가져올 수 없게 된 자리의 한 줄 — 확정됐거나(호스트·자동), 스코어가 없어 확정은 안 됐지만 기한이 지났다 */
export const claimClosedText = (confirmed: boolean): string =>
    confirmed ? '확정된 매칭이라 이 기록은 계정으로 가져올 수 없습니다.' : '경기가 끝나고 24시간이 지나 이 기록은 계정으로 가져올 수 없습니다.'

export type InviteView = {
    match: TennisMatch
    hostName: string
    roster: InviteRosterEntry[]
    me?: InviteMe
    /** 읽기 전용 보드에 넘기는 게임 — 선수의 `userId`는 회원 id가 아니라 초대용 key */
    games: Game[]
    /** 보드의 선수 풀(명단) */
    pool: PoolPlayer[]
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const gender = (v: unknown): 'male' | 'female' | undefined => (v === 'male' || v === 'female' ? v : undefined)
const kind = (v: unknown): InviteKind => (v === 'host' || v === 'guest' ? v : 'member')

/**
 * 초대 화면의 회원 이름 — **「김*수」만**(12-15 밤). 비로그인도 여는 화면이고 RPC가 닉네임을 주지 않으며, 개인정보처리방침이
 * 초대 화면에서는 닉네임이 보이지 않는다고 적는다(이름 표기 규칙의 유일한 예외). 탈퇴한 회원은 「탈퇴한 회원」 그대로, 비회원은 적은 이름 그대로.
 */
const memberName = (name: string): string => (name === RESERVED_WITHDRAWN_NAME ? name : maskName(name))

/** @param pickedName 다른 기기에서 고른 내 이름(쿠키) — 명단의 비회원일 때만 인정한다 */
export function toInviteView(raw: unknown, pickedName?: string): InviteView | null {
    const root = obj(raw)
    const row = obj(root.match)
    if (typeof row.id !== 'string') return null
    // host_id는 DB가 빼고 준다 — 도메인 타입의 자리만 채운다
    const match = mapMatchRow({ ...(row as unknown as MatchRow), host_id: '' })

    const roster = list(root.roster).map((e): InviteRosterEntry => {
        const r = obj(e)
        const k = kind(r.kind)
        const name = String(r.name ?? '')
        return { key: String(r.key), name: k === 'guest' ? name : memberName(name), gender: gender(r.gender), kind: k, deleted: r.deleted === true }
    })
    const pool = roster.map((r): PoolPlayer => ({
        key: r.key, userId: r.kind === 'guest' ? undefined : r.key, name: r.name, gender: r.gender, isMember: r.kind !== 'guest',
    }))
    const games = list(root.games).map((e, i): Game => {
        const g = obj(e)
        const players = list(g.players).map((p): GamePlayer => {
            const s = obj(p)
            return {
                team: s.team === 2 ? 2 : 1,
                slot: s.slot === 2 ? 2 : 1,
                userId: s.member === true ? String(s.key) : undefined,
                name: s.member === true ? memberName(String(s.name ?? '')) : String(s.name ?? ''),
                gender: gender(s.gender),
            }
        })
        return {
            id: `invite-${i + 1}`, matchId: match.id, createdBy: '', matchType: match.matchType, playedAt: match.playedAt,
            sets: mapSets(g.sets), players, locked: true, createdAt: '',
        }
    })
    // 나 — 등록한 기기(DB가 확인한 meKey)가 먼저, 없으면 고른 이름. 둘 다 지금 명단에 있는 비회원이어야 한다
    const guestOf = (key: string | undefined) => roster.find((r) => r.kind === 'guest' && r.key === key)
    const owned = guestOf(typeof root.meKey === 'string' ? root.meKey : undefined)
    const picked = owned ? undefined : guestOf(pickedName ? `guest:${pickedName.trim()}` : undefined)
    const me = owned ? { key: owned.key, name: owned.name, owner: true } : picked ? { key: picked.key, name: picked.name, owner: false } : undefined
    return { match, hostName: typeof root.hostName === 'string' ? memberName(root.hostName) : '', roster, me, games, pool }
}

/**
 * 비회원 자리를 계정으로 가져올 수 있나 — **최종 확정 전 ∧ 자동 확정 시각(경기 종료 + 24시간) 전**(0132·0133, DB `claim_match_guest`의 거울).
 * 시각을 따로 보는 까닭: 예약 작업은 30분마다 돌고, 스코어가 없는 매칭은 자동 확정되지 않는다 — 그래도 기한은 하나다.
 * 모집 마감·정원과는 상관없다(자리 수가 그대로다 — 4/4에서도 된다). 닫힌 매칭의 초대 화면은 가져오기를 약속하지 않는다.
 */
export function inviteClaimOpen(view: Pick<InviteView, 'match'>, now: Date = new Date()): boolean {
    return !view.match.confirmedAt && matchAutoConfirmAt(view.match).getTime() > now.getTime()
}

/** 링크로 새로 참가할 수 없는 까닭 — 확정 → 모집 마감 → 정원 순으로 하나(DB `join_match_as_guest`·`join_match`의 거울) */
export type InviteBlockedReason = 'confirmed' | 'closed' | 'full'

export function inviteBlockedReason(view: Pick<InviteView, 'match' | 'roster'>): InviteBlockedReason | null {
    const { match, roster } = view
    if (match.confirmedAt) return 'confirmed'
    if (match.closedAt) return 'closed'
    if (roster.length >= match.capacity) return 'full'
    return null
}

/** 링크로 새로 참가할 수 있나 — 경기 시작은 막지 않는다 */
export function inviteJoinBlocked(view: Pick<InviteView, 'match' | 'roster'>): boolean {
    return inviteBlockedReason(view) !== null
}

/**
 * 참가가 막힌 **로그인 회원**에게 맨 위 한 줄(12-16 오너 결정 — 초대 화면의 회원 보기). 까닭을 하나로 말한다.
 * 까닭이 없는데 막혔으면(시도 제한 등 잠깐의 실패) 다시 시도하게 한다 — 화면이 [다시 참가하기]를 함께 세운다.
 */
export const INVITE_BLOCKED_TEXT: Record<InviteBlockedReason, string> = {
    confirmed: '최종 확정된 매칭이라 새로 참가할 수 없습니다.',
    closed: '호스트가 모집을 마감한 매칭이라 새로 참가할 수 없습니다.',
    full: '정원이 다 찬 매칭이라 새로 참가할 수 없습니다.',
}
export const INVITE_RETRY_TEXT = '지금은 참가하지 못했습니다. 잠시 후 다시 시도해 주세요.'

/** 초대 링크로 참가하지 못한 로그인 회원이 돌아가는 곳 — 착지 라우트와 로그인·가입 직후의 착지가 같은 주소를 쓴다(12-16) */
export const INVITE_JOIN_BLOCKED = 'blocked'
export const inviteBlockedPath = (token: string): string => `/invite/${encodeURIComponent(token)}?join=${INVITE_JOIN_BLOCKED}`
/** 참가·승계에 성공한 뒤의 매칭 주소 — 승계했으면 상세가 한 줄로 알린다 */
export const invitedMatchPath = (matchId: string, claimed: boolean): string =>
    claimed ? `/matches/${matchId}?notice=${GUEST_CLAIMED_NOTICE}` : `/matches/${matchId}`
