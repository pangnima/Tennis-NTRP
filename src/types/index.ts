export type User = {
    id: string
    name: string
    nickname: string
    role: 'admin' | 'member'
    profileImage?: string
    gender: 'male' | 'female'
    dominantHand: 'right' | 'left'
    ntrp: number            // 가입 시 자가선언 NTRP (불변 시드, 빈 값 방지용)
    personalNtrp?: number   // 개인경기 기반 동적 NTRP 캐시(진화값). 미보유 시 undefined
    personalStep?: number   // 티어 사다리의 지금 칸(티어 × 3 + 단계, 21 = 챌린저) — personalNtrp와 함께 쓰이는 캐시
    tennisStartDate: string   // 'YYYY-MM-01' (년/월만 입력, 일은 1로 고정)
    racketBrand?: string      // 주력 라켓 브랜드 (프리셋 한글 라벨 또는 기타 직접 입력). 설정에서 수정 가능
    racketModel?: string      // 주력 라켓 모델명 (선택)
    createdAt: string
    statsHidden: boolean  // true면 승률·승무패를 타인에게 비공개
    messageOpen: boolean  // 쪽지 받기(0127 — `message_policy`가 'none'이 아니면 true). 끄면 받지도 보내지도 않는다
    friendOpen: boolean   // 친구 요청 받기(0147 — `friend_policy`가 'none'이 아니면 true). 꺼도 내가 보내는 요청은 된다
    deletedAt?: string | null  // 탈퇴 시각(soft delete). 있으면 화면은 이름·메타·NTRP 대신 '탈퇴한 회원'과 배지만
}

// ── 종목·코트 ────────────────────────────────

export type MatchType = 'singles' | 'men_doubles' | 'women_doubles' | 'mixed_doubles'

export type CourtSurface = 'hard' | 'clay' | 'grass' | 'other'

// ── 관점 경기 — 통계·레이팅이 읽는 모양(`toPersonalMatch`가 게임을 보는 사람 관점으로 바꾼다) ──

export type PersonalMatchWinner = 'me' | 'opponent' | 'draw'

export type PersonalMatchSetScore = {
    me: number
    opp: number
    // 복식에서 애드(백) 코트를 맡은 선수 역할 (선택, 단식/미지정은 undefined)
    myAd?: 'me' | 'partner'
    oppAd?: 'opponent' | 'opponent2'
}

export type PersonalMatch = {
    id: string
    opponentName: string
    opponentUserId?: string  // 회원 상대면 users.id, 비회원 상대는 undefined
    opponentDominantHand?: 'right' | 'left'  // 외부 상대 직접 입력 시 손잡이 (회원/미입력은 undefined)
    // ── 복식 전용: 내 파트너 (단식이면 모두 undefined) ──
    partnerUserId?: string
    partnerName?: string
    partnerNtrp?: number    // 복식 파트너 추정 NTRP(선택) — 개인 레이팅 '내 팀' 블렌드에 반영
    // ── 복식 전용: 상대팀 2번째 선수 (단식이면 모두 undefined) ──
    opponent2UserId?: string
    opponent2Name?: string
    opponent2DominantHand?: 'right' | 'left'
    opponent2Ntrp?: number  // 복식 상대2 추정 NTRP — 개인 레이팅 상대팀 평균에 반영
    playedAt: string        // "2025-04-12"
    playedTime?: string     // "18:30" (선택, 요일×시간 히트맵용). 미입력 시 undefined
    matchType: MatchType
    surface?: CourtSurface
    // 한 게임 = 스코어 하나(0105) — 길이는 언제나 1이다(스코어 없는 「예정」 게임은 관점 경기로 만들지 않는다).
    // 복식의 애드/듀스 자리는 그 스코어의 myAd/oppAd.
    setScores: PersonalMatchSetScore[]
    /** 그 스코어의 승패(보는 사람 기준) */
    winner: PersonalMatchWinner
    opponentNtrp?: number   // 상대(단식)/상대1(복식) 추정 NTRP — 개인 레이팅 상대 레이팅. 미입력 시 undefined
    notes?: string
    createdAt: string
}

// ── 알림 (0094 테이블 · 0096 타입, Week 72) ─────────────────────────────────────
// DB `notifications.type` CHECK와 1:1(26종). 문구·링크는 lib/notifications/labels.ts가 단일 출처, 언제·누구에게는 docs/notifications.md.
export const NOTIFICATION_TYPES = [
    'match_added', 'match_joined', 'match_left', 'match_confirmed', 'match_deleted', 'match_tomorrow',
    'match_applied', 'match_approved', 'match_declined', 'match_removed', 'match_commented', 'match_settlement',
    // 일정(0135) — 호스트가 일시·코트를 바꿨다 · 경기가 끝나 자동 확정 시각을 알린다
    'match_updated', 'match_ended',
    'game_recorded', 'game_updated', 'game_deleted',
    // 커뮤니티 · 쪽지(0126·0127) — 매칭이 아니라 payload.postId · actorUserId가 갈 곳을 말한다
    'post_commented', 'message_received',
    // 주간 리포트(0139) — 매칭도 보낸 사람도 없다. payload의 숫자가 문구의 재료다
    'weekly_report',
    // 친구(0144) — 요청이 왔다 · 내 요청을 수락했다. 갈 곳은 친구 화면 · 그 사람의 통계(`actorUserId`)
    'friend_requested', 'friend_accepted',
    // 클럽(0151) — 가입 신청이 왔다 · 내 자격이 바뀌었다(가입 승인 · 운영진 · 클럽장) · 새 공지 · 새 클럽 매칭. 갈 곳은 `payload.clubId`
    'club_applied', 'club_role', 'club_notice', 'club_match',
] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

/**
 * 알림 payload — 매칭 스냅샷 + `actorName` + 타입별 키. 전부 **스냅샷**이라 매칭·사람이 지워져도 문구가 선다.
 * 키 이름은 `matchTitle`의 입력과 맞춰 두어 변환 없이 읽는다.
 */
export type NotificationPayload = {
    playedAt?: string
    playedTime?: string
    durationMinutes?: number
    matchType?: MatchType
    courtName?: string
    hostName?: string
    actorName?: string
    /** match_confirmed — 호스트가 아니라 자동으로 확정됐다(0133 — 경기 종료 + 24시간, 스코어 있는 게임이 있을 때. 0118은 「스코어가 24시간 동안 바뀌지 않으면」이었다) */
    auto?: boolean
    /** match_declined — 신청이 취소된 이유(0101): 모집 마감 · 비공개 전환. 없으면 호스트의 거절 */
    reason?: 'closed' | 'private'
    /** match_joined — 회원이 아니라 **비회원**이 명단에 올랐다(0108). 참가자가 넣었으면 actorName이 그 사람 */
    guestName?: string
    /** match_joined + guestName — 비회원이 초대 링크로 스스로 등록했다 */
    viaLink?: boolean
    /** match_joined — 회원이 명단의 **비회원 자리를 이어받았다**(0132 승계). 값은 그 비회원의 이름 — 자리 수는 그대로다 */
    claimedGuest?: string
    /** match_updated — 무엇이 바뀌었나(0135 · 0165): 일시·길이 · 코트 이름·번호 · 코트비. 바뀐 뒤의 일시 · 코트 이름은 위의 스냅샷이 말한다 */
    changed?: ('when' | 'court' | 'fee')[]
    /** match_updated(0165) — 바뀐 항목의 **바뀌기 전** 값(바뀐 항목의 것만, 비어 있던 값은 없다). 옛 행에는 없다 — 그때는 문장만 말한다 */
    before?: { playedAt?: string; playedTime?: string; durationMinutes?: number; courtName?: string; courtNo?: string; courtFee?: number }
    /** match_updated(0165) — 바뀐 뒤의 코트 번호 · 코트비(공통 스냅샷에 없는 두 칸 — 그 항목이 바뀌었을 때만, 비웠으면 없다) */
    courtNo?: string
    courtFee?: number
    /** weekly_report(0139) — 지난주(월~일)의 전적과 NTRP 변화. `weekStart`가 그 주의 월요일(링크 `/weekly?week=`) */
    weekStart?: string
    weekEnd?: string
    games?: number
    wins?: number
    losses?: number
    draws?: number
    ntrpDelta?: number | null
    /** match_ended — 경기 종료 시점에 스코어가 있었나(0137). false면 「오늘 경기 기록을 입력해 주세요」, true면 자동 확정 시각 안내 */
    hasScores?: boolean
    /** game_recorded — 매칭 보드에 **처음** 들어간 스코어다(0137). 휴대폰 알림은 이 한 번만 울린다(매칭당 1회) */
    firstScore?: boolean
    /** match_settlement — 정산 사건(0121): 호스트가 시작 · 내가 정산 완료로 표시됨 */
    event?: 'started' | 'paid'
    /** match_settlement — 1인당 금액(원) */
    amount?: number
    /** post_commented — 댓글이 달린 내 글(0126). 제목은 스냅샷 */
    postId?: string
    postTitle?: string
    /** post_commented — 내 댓글에 달린 답글이다(0141). `commentId` = 그 답글(링크가 그 자리로 간다) */
    reply?: boolean
    commentId?: string
    /** 클럽 알림 넷(0151) — 그 클럽. 이름은 스냅샷이라 클럽이 닫히거나 이름이 바뀌어도 문구가 선다 */
    clubId?: string
    clubName?: string
    /** club_role — 내가 된 자격: `member` 가입 승인 · `officer` 운영진 지정 · `owner` 클럽장을 넘겨받았거나(actorName 있음) 이어받았다(없음) */
    role?: 'member' | 'officer' | 'owner'
}

export type Notification = {
    id: string
    type: NotificationType
    matchId: string | null
    gameId: string | null
    actorUserId: string | null
    payload: NotificationPayload
    createdAt: string
    readAt: string | null
}

// ── 게임·매칭 (0096 재구축 — 게임 1건 = 1행, 관점은 읽을 때 만든다) ──────────

/** 세트 하나 = 통계의 게임 하나. t1Ad/t2Ad = 그 팀에서 애드(백) 코트에 선 사람의 slot — 복식만, 미지정은 undefined. */
export type GameSet = { t1: number; t2: number; t1Ad?: 1 | 2; t2Ad?: 1 | 2 }

export type GamePlayer = {
    team: 1 | 2
    slot: 1 | 2            // 단식은 언제나 1
    userId?: string        // 없으면 비회원(이름이 정체성)
    name: string           // 회원이면 기록 시점 이름 스냅샷
    hand?: 'right' | 'left'
    ntrp?: number          // 기록 시점 스냅샷
    gender?: 'male' | 'female'  // 비회원만(0107) — 회원의 성별은 프로필이 정본
    deleted?: boolean      // 탈퇴한 회원 — 이름은 스냅샷 그대로, 화면은 배지만
}

export type Game = {
    id: string
    matchId?: string       // 없으면 매칭 없이 직접 기록
    createdBy: string
    matchType: MatchType
    playedAt: string       // "2026-11-25"
    playedTime?: string    // "18:00"
    /** 직접 기록의 길이(분, 0105) — 매칭 게임은 매칭의 값을 읽는다 */
    durationMinutes?: number
    surface?: CourtSurface
    courtName?: string
    /** 직접 기록의 코트 번호(0105) */
    courtNo?: string
    notes?: string
    /** 스코어 — **한 줄에 하나**(0105). 비어 있으면 매칭의 예정 게임 */
    sets: GameSet[]
    players: GamePlayer[]
    updatedBy?: string     // 마지막으로 고친 사람(생성만 했으면 없음)
    updatedByName?: string
    updatedAt?: string
    locked: boolean        // 매칭 최종 확정 또는 게임 잠금 — 수정·삭제 불가
    createdAt: string
}

export type TennisMatch = {
    id: string
    hostId: string
    /** 방 제목(0101) — 새 매칭은 필수, 그 전 매칭은 없다(`displayMatchTitle`이 종목으로 대신 부른다) */
    title?: string
    matchType: MatchType
    playedAt: string
    playedTime?: string
    durationMinutes: number
    surface?: CourtSurface
    courtName?: string
    /** 코트 번호(0102, 선택) — 「3」「3, 4」「A」. 표시는 `formatCourt` */
    courtNo?: string
    /** 코트 비용 총액(원, 0104) — 선택. 화면이 정원으로 나눠 1인당 금액을 보여 준다 */
    courtFee?: number
    /** 정원(0104, 호스트 포함) — 차면 신청·입장을 막는다 */
    capacity: number
    notes?: string
    isListed: boolean
    confirmedAt?: string   // 호스트 최종 확정 시각 — 있으면 게임이 잠긴다
    /** 모집 마감 시각(0101) — 매칭 상태가 아니라 모집 여부다. 있으면 신청·입장을 받지 않는다 */
    closedAt?: string
    /** 클럽 매칭의 꼬리표(0152) — 없으면 클럽과 무관한 매칭 */
    clubId?: string
    /** 「클럽 회원만」(0152) — 클럽 회원과 참가자만 보고, 클럽 회원은 신청 없이 바로 참가한다. 공개 매칭의 한 갈래다(`isListed`는 참) */
    clubOnly?: boolean
    /** 클럽 이름 — 내가 볼 수 있는 클럽일 때만 온다(비공개 클럽의 이름은 클럽 밖 회원에게 가지 않는다) */
    clubName?: string
    createdAt: string
}
