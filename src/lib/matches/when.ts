/**
 * 매칭의 시간 표기와 종료 시각 — DB `match_end_at`(0096)의 거울(규칙이 같아야 한다: 시각을 모르면 그날 전체).
 * 시간은 시작 시각 + 소요 시간으로 둔다(자정을 넘겨도 종료 < 시작이 되지 않는다).
 */
import { MATCH_TYPE_LABELS } from '@/lib/design/match-type-style'
import { formatDayLongWithWeekday, formatDayWithWeekday } from '@/lib/format'
import { isMatchFull } from '@/lib/matches/fee'
import type { TennisMatch } from '@/types'

export const DURATION_OPTIONS = [60, 90, 120, 150, 180, 240, 300, 360] as const
export const DEFAULT_DURATION_MINUTES = 120

/** 분 → '2시간' · '1시간 30분' */
export function formatDurationLabel(minutes: number): string {
    if (!Number.isFinite(minutes) || minutes <= 0) return ''
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    if (h === 0) return `${m}분`
    return m === 0 ? `${h}시간` : `${h}시간 ${m}분`
}

function addMinutes(hhmm: string, minutes: number): string {
    const total = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + minutes) % 1440
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** '10:00~12:00' — 시각을 모르면 빈 문자열 */
export function formatMatchHours(playedTime: string | undefined, durationMinutes: number): string {
    const start = playedTime?.slice(0, 5)
    if (!start || !/^\d{2}:\d{2}$/.test(start)) return ''
    return `${start}~${addMinutes(start, durationMinutes)}`
}

/**
 * 종료 시각 보기 — 시작 시각 + `DURATION_OPTIONS` 각각을 「18:00 (2시간)」으로. 자정을 넘기면 「다음 날 01:00 (2시간)」.
 * 값은 길이(분)라 시작을 바꿔도 길이가 유지되고 종료가 따라 움직인다(DB는 `duration_minutes` 그대로).
 * `end`·`nextDay`는 닫힌 칸의 짧은 보기용 — 칸이 좁아 「18:00」만 그린다(12-11: 긴 라벨이 320·640·1280px에서 잘렸다).
 */
export function endTimeOptions(start: string): { value: string; label: string; end: string; nextDay: boolean }[] {
    const valid = /^\d{2}:\d{2}/.test(start)
    const startMin = valid ? Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) : 0
    return DURATION_OPTIONS.map((m) => {
        const end = valid ? addMinutes(start.slice(0, 5), m) : ''
        const nextDay = valid && startMin + m >= 1440
        const at = valid ? `${nextDay ? '다음 날 ' : ''}${end} ` : ''
        return { value: String(m), label: `${at}(${formatDurationLabel(m)})`.trim(), end, nextDay }
    })
}

/**
 * 매칭 만들기의 기본 일시 — **다음 정각**(지금 15:20이면 16시). 늦은 밤(다음 정각이 23시 이후)은 다음 날 9시,
 * 새벽(다음 정각이 6시 전)은 그날 9시. 직접 기록의 기본값(오늘 현재 시)을 쓰면 만들자마자 이미 시작한 매칭이 된다.
 */
export function nextMatchStart(now: Date = new Date()): { playedAt: string; playedTime: string } {
    const kst = new Date(now.getTime() + 9 * 3_600_000)
    const hour = kst.getUTCHours() + 1
    if (hour >= 23) kst.setUTCDate(kst.getUTCDate() + 1)
    const playedTime = hour >= 23 || hour < 6 ? '09:00' : `${String(hour).padStart(2, '0')}:00`
    return { playedAt: kst.toISOString().slice(0, 10), playedTime }
}

type WhenInput = Pick<TennisMatch, 'playedAt' | 'playedTime' | 'durationMinutes'>

/** '11.26 (목) 10:00~12:00' — **목록·카드의 일시**. 날짜 모양은 매칭 카드의 날짜 칸(`formatDayWithWeekday`)과 같다(12-16) */
export function formatMatchWhen(m: WhenInput): string {
    const hours = formatMatchHours(m.playedTime, m.durationMinutes)
    const day = formatDayWithWeekday(m.playedAt)
    return hours ? `${day} ${hours}` : day
}

/**
 * 알림의 매칭 한 줄 — 일시 · 코트 · 종목. 방 제목(0101, `displayMatchTitle`)은 목록·상세의 이름이고,
 * 알림은 "언제 어디 매칭"이 먼저 읽혀야 해서 이 모양을 그대로 둔다(제목은 바뀔 수 있어 스냅샷과도 어긋난다).
 */
export function matchTitle(m: WhenInput & Pick<TennisMatch, 'courtName' | 'matchType'>): string {
    return [formatMatchWhen(m), m.courtName?.trim() || null, MATCH_TYPE_LABELS[m.matchType]].filter(Boolean).join(' · ')
}

export function matchEndAt(m: WhenInput): Date {
    if (!m.playedTime) {
        const next = new Date(`${m.playedAt}T00:00:00+09:00`)
        next.setUTCDate(next.getUTCDate() + 1)
        return next
    }
    return new Date(new Date(`${m.playedAt}T${m.playedTime.slice(0, 5)}:00+09:00`).getTime() + m.durationMinutes * 60_000)
}

/**
 * 자동 확정 시각 = **경기 종료 + 24시간**(0133 — DB `match_auto_confirm_at`의 거울). 기한을 정하는 것은 매칭의 일시·길이뿐이라
 * 스코어를 고쳐도, 비회원 자리를 승계해도 늦춰지지 않는다. 비회원 자리 승계도 이 시각에 닫힌다(`inviteClaimOpen`).
 * 실제 확정은 예약 작업(30분 주기)이 스코어 있는 게임이 있는 매칭에 건다 — 화면은 이 시각으로 미리 말한다.
 */
export function matchAutoConfirmAt(m: WhenInput): Date {
    return new Date(matchEndAt(m).getTime() + 24 * 60 * 60_000)
}

/**
 * '12월 16일 (수) 20:30'(KST) — **기한을 말하는 자리**(자동 확정 안내 · 승계 기한). 서버·브라우저 어디서 불러도 같은 글자다.
 * 목록의 날짜 칸(「12.16 (수)」)과 달리 문장 속에서는 긴 모양을 쓴다 — 표와 문장의 자리가 다르다(12-16, `lib/format`).
 */
export function formatDeadline(at: Date): string {
    const kst = new Date(at.getTime() + 9 * 60 * 60_000)
    const time = `${String(kst.getUTCHours()).padStart(2, '0')}:${String(kst.getUTCMinutes()).padStart(2, '0')}`
    const day = `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}-${String(kst.getUTCDate()).padStart(2, '0')}`
    return `${formatDayLongWithWeekday(day)} ${time}`
}

/** 보드 아래 「기록 마무리」 줄의 재료 — 문구 · 자동 확정 시각이 지났나 · 이 사람에게 [최종 확정]을 주나 */
export type ConfirmGuide = { text: string; overdue: boolean; canConfirm: boolean }

/**
 * 게임 보드 아래 「기록 마무리」 줄(확정 전 매칭의 참가 회원에게, 12-17) — 스코어를 넣은 뒤 할 일을 역할마다 한 문장으로 말한다.
 *   · 호스트: 확인하고 [최종 확정] — 버튼도 이 줄에 있다(매칭룸 머리에서 옮겨 왔다. 「게임 기록하기」 화면에는 아예 없어 확정을 못 찾았다)
 *   · 참가자: 확인하고 틀리면 [수정] — 잠그는 손은 호스트 하나(0118)와 자동 확정뿐이라 버튼은 없다(오너 결정 12-17)
 * 기한 전에는 스코어가 있을 때만 말하고, 기한이 지났으면 스코어가 없어도 말한다(지금 적는 스코어가 곧 잠긴다 — 늦은 기록의 유예는 아직 없다).
 * [최종 확정]은 스코어 있는 게임이 있을 때만 준다 — DB `set_match_confirmed`의 `match_empty`와 같은 눈높이.
 */
export function confirmGuide(m: WhenInput, { hasScore, isHost }: { hasScore: boolean; isHost: boolean }, now: Date = new Date()): ConfirmGuide | null {
    const at = matchAutoConfirmAt(m)
    const canConfirm = isHost && hasScore
    if (at.getTime() <= now.getTime()) {
        return { overdue: true, canConfirm, text: '자동 확정 시각(경기 종료 24시간 뒤)이 지났습니다. 지금 저장하는 스코어는 30분 안에 확정되어 누구도 고칠 수 없습니다.' }
    }
    if (!hasScore) return null
    const deadline = formatDeadline(at)
    const text = isHost
        ? `스코어가 맞는지 확인해 주세요. 맞으면 [최종 확정]을 눌러 기록을 잠급니다. 누르지 않아도 ${deadline}에 자동으로 확정됩니다.`
        : `스코어가 맞는지 확인해 주세요. 틀린 곳은 줄의 [수정]으로 고칩니다. 호스트가 [최종 확정]을 누르거나 ${deadline}에 자동으로 확정되면 누구도 고칠 수 없습니다.`
    return { overdue: false, canConfirm, text }
}

/**
 * 참가 신청이 닫히는 시각 = 경기 시작(시각을 모르면 그날 끝). DB `match_start_at`의 거울 —
 * 이 시각이 지나면 [참가 신청] 대신 「신청 마감」을 보이고, 남은 신청은 예약 작업이 지운다.
 */
export function matchStartAt(m: Pick<WhenInput, 'playedAt' | 'playedTime'>): Date {
    if (!m.playedTime) {
        const next = new Date(`${m.playedAt}T00:00:00+09:00`)
        next.setUTCDate(next.getUTCDate() + 1)
        return next
    }
    return new Date(`${m.playedAt}T${m.playedTime.slice(0, 5)}:00+09:00`)
}

/** 시작 시각이 지금이거나 이미 지났나 — 매칭 폼의 주의 문구(만들기는 막지 않는다). 날짜·시각이 비면 false */
export function hasStarted(m: Pick<WhenInput, 'playedAt' | 'playedTime'>, now: Date = new Date()): boolean {
    if (!m.playedAt || !m.playedTime) return false
    return matchStartAt(m).getTime() <= now.getTime()
}

/**
 * 모집이 닫혔나 — 호스트가 **모집 마감**했거나(0101), 확정됐거나, 경기가 시작됐거나, **정원이 찼다**(0104 — `memberCount`를
 * 넘겼을 때만 본다). 넷 다 화면에는 「모집 마감」 한 말로 보인다.
 * 모집 마감은 매칭 상태가 아니다(상태는 확정 전/확정됨 둘) — 「신청 중」처럼 따로 붙는 표시다.
 */
export function isRecruitmentClosed(
    m: Pick<TennisMatch, 'playedAt' | 'playedTime' | 'confirmedAt' | 'closedAt'> & { capacity?: number },
    now: Date = new Date(),
    memberCount?: number | null,
): boolean {
    if (!!m.confirmedAt || !!m.closedAt || matchStartAt(m).getTime() <= now.getTime()) return true
    return m.capacity != null && isMatchFull(m.capacity, memberCount)
}

/**
 * 「모집 마감」 **칩**을 다는가(목록 줄 · 상세 머리, 확정 전 매칭) — 공개 매칭은 [참가 신청] 자리와 같은 판정(`isRecruitmentClosed` — 경기 시작 포함)이다.
 * 칩은 호스트 마감 · 정원만 보던 때, 이미 시작한 공개 매칭이 목록 · 머리에는 칩이 없고 들어가면 버튼 자리에만 「모집 마감」이 섰다(12-24).
 * 비공개는 시작한 뒤에도 비밀번호 · 초대 링크로 들어오므로 시작 시각을 보지 않는다.
 * **「클럽 회원만」 매칭(0152)도 같다** — 신청이 없고 클럽 회원이 바로 들어온다(DB `join_match`가 시작 시각을 보지 않는다).
 * 상세의 [참가] 자리도 이 판정을 읽는다.
 */
export function showsClosedChip(
    m: Pick<TennisMatch, 'playedAt' | 'playedTime' | 'confirmedAt' | 'closedAt' | 'isListed' | 'clubOnly'> & { capacity?: number },
    now: Date,
    memberCount?: number | null,
): boolean {
    if (m.confirmedAt) return false
    if (m.isListed && !m.clubOnly) return isRecruitmentClosed(m, now, memberCount)
    return !!m.closedAt || (m.capacity != null && isMatchFull(m.capacity, memberCount))
}

/**
 * 화면의 상태는 둘뿐 — 호스트가 최종 확정했으면 `확정됨`, 아니면 `확정 전`(`MATCH_STATUS_LABEL`).
 * 주의: 확정하지 않은 상태의 **옛 라벨은 「진행 중」**이었다(Week 72~12-13). 경기가 진행 중이라는 뜻으로 읽혀
 * 시작 두 시간 전 매칭도 「진행 중」으로 보였고(12-14 QA), 「확정됨」의 착이 되는 낱말도 아니었다.
 * 뜻이 하나 늘거나 줄지는 않았다 — 상태는 여전히 둘이다(오너 결정 11-26 유지).
 */
export type MatchStatus = 'unconfirmed' | 'confirmed'
export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = { unconfirmed: '확정 전', confirmed: '확정됨' }

export function matchStatus(m: Pick<TennisMatch, 'confirmedAt'>): MatchStatus {
    return m.confirmedAt ? 'confirmed' : 'unconfirmed'
}

/**
 * 목록을 「다가오는 / 지난」으로 가른다 — 기준은 **종료 시각**(일정이 끝나면 지난 쪽, 진행 중인 경기는 다가오는 쪽).
 * 경기일로 가르면 오늘 오전에 끝난 매칭이 자정까지 [전체]에 남았다(「일정이 지나면 안 보이게」 — 오너 요청 11-26).
 * 다가오는 것은 가까운 일정이 위, 지난 것은 최근이 위다(둘 다 "지금에서 가까운 순").
 */
export function splitMatchesByEnd<T extends WhenInput>(matches: T[], now: Date = new Date()): { upcoming: T[]; past: T[] } {
    const key = (m: T) => `${m.playedAt} ${m.playedTime ?? ''}`
    const ended = (m: T) => matchEndAt(m).getTime() <= now.getTime()
    const upcoming = matches.filter((m) => !ended(m)).sort((a, b) => key(a).localeCompare(key(b)))
    const past = matches.filter(ended).sort((a, b) => key(b).localeCompare(key(a)))
    return { upcoming, past }
}
