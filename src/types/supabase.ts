/**
 * 앱이 쓰는 DB 타입 = 생성본(`supabase.generated.ts`) + 덮어쓰기 한 층.
 *
 * 생성기는 함수 인자·반환을 전부 non-null로 적는다(Postgres 함수 시그니처에 nullable 정보가 없다). 그런데 RPC는
 * 빈 칸을 null로 받고(코트 번호·메모·비용…) null을 돌려준다(사진·NTRP…). 그 칸만 여기서 `| null`로 되돌린다.
 * 테이블 타입은 생성본 그대로다. 생성본을 새로 붙인 뒤 tsc가 null을 넘기는 호출부에서 터지면 그 칸을 아래 표에 더한다.
 */
import type { Database as Generated, Json } from './supabase.generated'

export type { Json }

type Fns = Generated['public']['Functions']

/** T의 K 칸만 `| null`을 더한다 — 선택(?) 여부는 그대로 지킨다(동형 매핑) */
type OrNull<T, K extends keyof T> = { [P in keyof T]: P extends K ? T[P] | null : T[P] }

/** 함수 F의 인자 A칸 · 반환 행의 R칸을 nullable로 */
type Fix<F extends keyof Fns, A extends keyof Fns[F]['Args'] = never, R extends keyof RowOf<F> = never> = Omit<Fns[F], 'Args' | 'Returns'> & {
    Args: OrNull<Fns[F]['Args'], A>
    Returns: [R] extends [never] ? Fns[F]['Returns'] : OrNull<RowOf<F>, R>[]
}
type RowOf<F extends keyof Fns> = Fns[F]['Returns'] extends (infer Row)[] ? Row : never

type MatchFormArgs = 'p_court_no' | 'p_court_fee' | 'p_capacity' | 'p_duration_minutes' | 'p_notes' | 'p_password' | 'p_played_time' | 'p_surface'
type GameInfoArgs = 'p_court_name' | 'p_court_no' | 'p_duration_minutes' | 'p_notes' | 'p_played_at' | 'p_played_time' | 'p_surface'

type FunctionOverrides = {
    add_match_guest: Fix<'add_match_guest', 'p_gender' | 'p_hand'>
    update_match_guest: Fix<'update_match_guest', 'p_gender' | 'p_hand'>
    // 앱이 직접 부르는 곳은 주간 리포트 발송 하나(0139, service_role) — 매칭 · 게임 · 보낸 사람이 없는 알림이다
    send_notifications: Fix<'send_notifications', 'p_match_id' | 'p_game_id' | 'p_actor'>
    join_match_as_guest: Fix<'join_match_as_guest', 'p_gender' | 'p_hand'>
    create_match: Fix<'create_match', MatchFormArgs>
    update_match: Fix<'update_match', MatchFormArgs>
    record_game: Fix<'record_game', GameInfoArgs>
    record_game_once: Fix<'record_game_once', GameInfoArgs>
    update_game: Fix<'update_game', GameInfoArgs>
    get_my_account: Fix<'get_my_account', never, 'phone' | 'login_id'>
    get_member_rankings: Fix<'get_member_rankings', never, 'profile_image' | 'rating' | 'step'>
    // 클럽 랭킹(0159) — 전체 랭킹과 같은 열. 기간(p_since)이 없으면 전체, 로고 경로가 null이면 로고를 뗀다
    get_club_rankings: Fix<'get_club_rankings', 'p_since', 'profile_image' | 'rating' | 'step'>
    set_club_logo: Fix<'set_club_logo', 'p_path'>
    // 클럽 정기 모임(0160) — 코트 번호 · 코트 비용 · 메모는 선택
    save_club_recurring: Fix<'save_club_recurring', 'p_court_no' | 'p_court_fee' | 'p_notes'>
    search_court_names: Fix<'search_court_names', never, 'via'>
    // 친구 찾기(0157) — 닉네임이 없는 옛 행 · 사진을 올리지 않은 회원
    search_friends_candidates: Fix<'search_friends_candidates', never, 'nickname' | 'profile_image'>
    suggest_friends_from_matches: Fix<'suggest_friends_from_matches', never, 'nickname' | 'profile_image'>
    set_match_payment: Fix<'set_match_payment', 'p_user_id' | 'p_guest_name'>
    // 송금 링크(0140) — null = 지우기
    set_my_pay_link: Fix<'set_my_pay_link', 'p_pay_link'>
    create_post: Fix<'create_post', 'p_match_id' | 'p_password'>
    create_post_once: Fix<'create_post_once', 'p_match_id' | 'p_password'>
    update_post: Fix<'update_post', 'p_match_id' | 'p_password'>
    report_content: Fix<'report_content', 'p_note'>
    // 라켓(0143) — id가 null이면 새 라켓, 줄 이름 · 텐션은 선택
    save_racket: Fix<'save_racket', 'p_racket_id' | 'p_string_name' | 'p_tension'>
    // 클럽(0151) — 소개 · 가입 인사는 선택
    create_club: Fix<'create_club', 'p_intro'>
    create_club_once: Fix<'create_club_once', 'p_intro'>
    update_club: Fix<'update_club', 'p_intro'>
    apply_club: Fix<'apply_club', 'p_note'>
    // 클럽 매칭(0152) — 매칭 만들기와 같은 선택 칸(비밀번호는 없다: 클럽 매칭은 공개 매칭의 한 갈래다)
    create_club_match: Fix<'create_club_match', Exclude<MatchFormArgs, 'p_password'>>
    get_message_threads: Fix<'get_message_threads', never, 'peer_image' | 'last_body' | 'last_at'>
    clear_my_push_subscriptions: Fix<'clear_my_push_subscriptions', 'p_keep_endpoint'>
    get_push_jobs: Fix<'get_push_jobs', never, 'match_id' | 'game_id' | 'actor_user_id'>
}

export type Database = Omit<Generated, 'public'> & {
    public: Omit<Generated['public'], 'Functions'> & {
        Functions: Omit<Fns, keyof FunctionOverrides> & FunctionOverrides
    }
}
