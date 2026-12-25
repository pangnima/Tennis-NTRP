import 'server-only'

import { playedTogetherNote, type FriendCandidate, type FriendState } from '@/lib/friends/friend'
import type { PoolPlayer } from '@/lib/games/board'
import { derivePublicNtrp } from '@/lib/personal-matches/ntrp'
import { hostLabel, maskName, memberLabel } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

/** 친구 화면 · 초대 팝업의 회원 한 줄 — 이름은 서버가 가린 라벨이다(「닉네임(김*수)」) */
export type FriendMember = { id: string; label: string; nickname: string; profileImage?: string; since: string }

const MEMBER = 'id, name, nickname, profile_image, deleted_at'
type MemberRow = { id: string; name: string; nickname: string | null; profile_image: string | null; deleted_at: string | null }

/** 탈퇴한 회원은 뺀다 — 탈퇴하면 DB가 친구 · 요청을 지우지만(트리거), 그사이의 한 줄을 화면에 세우지 않는다 */
function toMember(row: MemberRow | null, since: string): FriendMember[] {
    if (!row || row.deleted_at != null) return []
    const nickname = row.nickname ?? ''
    return [{ id: row.id, label: hostLabel(nickname, maskName(row.name)), nickname, profileImage: row.profile_image ?? undefined, since }]
}

/** 내 친구 — 닉네임순. 두 사람당 한 행이라 내가 어느 칸에 있든 상대 쪽을 읽는다(RLS가 내 행만 준다) */
export async function fetchFriends(viewerId: string): Promise<FriendMember[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('friendships')
        .select(`created_at, low:users!friendships_user_low_fkey(${MEMBER}), high:users!friendships_user_high_fkey(${MEMBER})`)
    return (data ?? [])
        .flatMap((row) => toMember(row.low?.id === viewerId ? row.high : row.low, row.created_at))
        .sort((a, b) => (a.nickname || a.label).localeCompare(b.nickname || b.label, 'ko'))
}

/** 받은 요청 · 보낸 요청 — 최근 것부터 */
export async function fetchFriendRequests(viewerId: string): Promise<{ received: FriendMember[]; sent: FriendMember[] }> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('friend_requests')
        .select(`from_id, created_at, from:users!friend_requests_from_id_fkey(${MEMBER}), to:users!friend_requests_to_id_fkey(${MEMBER})`)
        .order('created_at', { ascending: false })
    const rows = data ?? []
    return {
        received: rows.filter((r) => r.from_id !== viewerId).flatMap((r) => toMember(r.from, r.created_at)),
        sent: rows.filter((r) => r.from_id === viewerId).flatMap((r) => toMember(r.to, r.created_at)),
    }
}

/** 나와 이 회원의 사이 — 남의 프로필 머리의 버튼이 읽는다 */
export async function fetchFriendState(viewerId: string, peerId: string): Promise<FriendState> {
    if (viewerId === peerId) return 'none'
    const supabase = await createClient()
    // 두 사람의 행만 — 순서(low/high · from/to)는 DB가 정하므로 두 칸 모두 「둘 중 하나」로 건다(주소에서 온 id를 필터 글자에 잇지 않는다)
    const pair = [viewerId, peerId]
    const [friend, request] = await Promise.all([
        supabase.from('friendships').select('user_low').in('user_low', pair).in('user_high', pair).maybeSingle(),
        supabase.from('friend_requests').select('from_id').in('from_id', pair).in('to_id', pair).maybeSingle(),
    ])
    if (friend.data) return 'friends'
    if (!request.data) return 'none'
    return request.data.from_id === viewerId ? 'sent' : 'received'
}

/** 내 친구의 id — 「친구가 연 매칭」 · 받은 요청 수처럼 이름이 필요 없는 자리 */
export async function fetchFriendIds(viewerId: string): Promise<Set<string>> {
    const supabase = await createClient()
    const { data } = await supabase.from('friendships').select('user_low, user_high')
    return new Set((data ?? []).map((r) => (r.user_low === viewerId ? r.user_high : r.user_low)))
}

/**
 * 「함께 친 회원」(0157) — 최근 180일에 나와 같은 게임에 있던 회원 가운데 [친구 요청]을 보낼 수 있는 사람(10명까지, 최근에 친 순).
 * 친구 · 오가는 요청 · 차단한 사이 · 탈퇴 · 요청을 받지 않는 회원은 DB가 뺀다. 이름은 여기서 가린다(「닉네임(김*수)」).
 */
export async function fetchFriendSuggestions(): Promise<FriendCandidate[]> {
    const supabase = await createClient()
    const { data } = await supabase.rpc('suggest_friends_from_matches')
    return (data ?? []).map((row): FriendCandidate => ({
        id: row.user_id, label: memberLabel({ name: row.name, nickname: row.nickname }), nickname: row.nickname ?? '',
        profileImage: row.profile_image ?? undefined, state: 'none', accepts: true, note: playedTogetherNote(row.games),
    }))
}

/** 받은 요청 수 — 내 정보의 「친구」 카드가 말한다 */
export async function fetchReceivedRequestCount(viewerId: string): Promise<number> {
    const supabase = await createClient()
    const { count } = await supabase.from('friend_requests').select('from_id', { count: 'exact', head: true }).eq('to_id', viewerId)
    return count ?? 0
}

const POOL = 'id, name, nickname, ntrp, personal_ntrp, stats_hidden, dominant_hand, gender, deleted_at'

/**
 * 게임 기록하기의 「친구」 줄 — 참가자 풀에 바로 올릴 수 있는 모양(닉네임순). 이름은 라벨이고 NTRP는 남에게 보이는 값이다
 * (통계 비공개면 가입 값 — `derivePublicNtrp`). 저장할 때는 DB가 프로필에서 다시 채운다.
 */
export async function fetchFriendPool(viewerId: string): Promise<PoolPlayer[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('friendships')
        .select(`low:users!friendships_user_low_fkey(${POOL}), high:users!friendships_user_high_fkey(${POOL})`)
    return (data ?? [])
        .flatMap((row): PoolPlayer[] => {
            const u = row.low?.id === viewerId ? row.high : row.low
            if (!u || u.deleted_at != null) return []
            const ntrp = derivePublicNtrp({
                ntrp: Number(u.ntrp ?? 0), personalNtrp: u.personal_ntrp != null ? Number(u.personal_ntrp) : undefined, statsHidden: u.stats_hidden ?? false,
            })
            const hand = u.dominant_hand === 'left' || u.dominant_hand === 'right' ? u.dominant_hand : undefined
            const gender = u.gender === 'male' || u.gender === 'female' ? u.gender : undefined
            return [{ key: u.id, userId: u.id, name: hostLabel(u.nickname ?? '', maskName(u.name)), ntrp, hand, gender, isMember: true }]
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
}
