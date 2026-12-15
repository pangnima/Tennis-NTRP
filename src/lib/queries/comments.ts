import 'server-only'

import type { MatchComment, SystemCommentPayload } from '@/lib/matches/comments'
import { maskName, memberLabel } from '@/lib/profile/mask-name'
import { fetchMemberLabels } from '@/lib/queries/member-labels'
import { createClient } from '@/lib/supabase/server'

type RawPayload = SystemCommentPayload & { userId?: string }

/**
 * 매칭 댓글 — **최근 `limit`개를 오래된 순으로**(읽는 순서) + 전체 수. 참가 회원이 아니면 RLS가 0행을 준다.
 * 작성자는 공개 컬럼만 읽는다(`users`는 컬럼 권한 — 0110).
 * 이름은 전부 서버에서 라벨로(12-15 밤 — 「닉네임(김*수)」): 작성자 · 자동 댓글의 행위자 · 정산 대상(`payload.userId`, 0136).
 * 0136 이전의 자동 댓글은 회원 id가 없어 그 매칭 명단의 실명과 맞춰 본다 — 비회원 이름은 그대로, 맞는 사람이 없으면 가린다.
 */
export async function fetchMatchComments(matchId: string, limit: number, viewerId: string): Promise<{ comments: MatchComment[]; total: number }> {
    const supabase = await createClient()
    const { data, count } = await supabase
        .from('match_comments')
        .select('id, kind, body, event, payload, created_at, author:users!match_comments_author_id_fkey(id, name, nickname, profile_image, deleted_at)', { count: 'exact' })
        .eq('match_id', matchId)
        .order('created_at', { ascending: false })
        .limit(limit)
    const rows = data ?? []
    const payloadIds = rows.map((r) => (r.payload as RawPayload | null)?.userId)
    const needsRoster = rows.some((r) => r.kind === 'system' && (r.payload as RawPayload | null)?.name && !(r.payload as RawPayload).userId)
    const [labels, roster] = await Promise.all([
        fetchMemberLabels(supabase, payloadIds, viewerId),
        needsRoster ? fetchRosterNames(supabase, matchId, viewerId) : null,
    ])
    const comments = rows.map((row): MatchComment => {
        const author = row.author
            ? {
                id: row.author.id,
                name: memberLabel({ name: row.author.name, nickname: row.author.nickname, deleted: row.author.deleted_at != null }, { self: row.author.id === viewerId }),
                nickname: row.author.nickname, profileImage: row.author.profile_image ?? undefined, deleted: row.author.deleted_at != null,
            }
            : null
        return {
            id: row.id,
            kind: row.kind === 'system' ? 'system' : 'user',
            body: row.body ?? undefined,
            event: row.event ?? undefined,
            payload: row.kind === 'system' ? labelPayload((row.payload ?? {}) as RawPayload, author?.name, labels, roster) : {},
            author,
            createdAt: row.created_at,
        }
    })
    return { comments: comments.reverse(), total: count ?? comments.length }
}

type Roster = { members: Map<string, string>; guests: Set<string> }

/** 명단의 실명 → 라벨, 비회원 이름 — 옛 자동 댓글(회원 id 없음)의 이름을 맞춰 보는 재료. 서버 안에서만 쓴다 */
async function fetchRosterNames(supabase: Awaited<ReturnType<typeof createClient>>, matchId: string, viewerId: string): Promise<Roster> {
    const [{ data: members }, { data: guests }] = await Promise.all([
        supabase.from('match_members').select('users(id, name, nickname, deleted_at)').eq('match_id', matchId),
        supabase.from('match_guests').select('name').eq('match_id', matchId),
    ])
    return {
        members: new Map((members ?? []).flatMap((m) => (m.users
            ? [[m.users.name, memberLabel({ name: m.users.name, nickname: m.users.nickname, deleted: m.users.deleted_at != null }, { self: m.users.id === viewerId })] as const]
            : []))),
        guests: new Set((guests ?? []).map((g) => g.name)),
    }
}

/** 자동 댓글의 재료를 화면 이름으로 — 문구는 `systemCommentText`가 이 값으로 만든다. `userId`는 브라우저로 보내지 않는다 */
function labelPayload(p: RawPayload, actorLabel: string | undefined, labels: ReadonlyMap<string, string>, roster: Roster | null): SystemCommentPayload {
    const out: SystemCommentPayload = { amount: p.amount }
    if (p.actorName) out.actorName = actorLabel ?? maskName(p.actorName)
    if (p.name) {
        out.name = p.userId
            ? (labels.get(p.userId) ?? maskName(p.name))
            : (roster?.members.get(p.name) ?? (roster?.guests.has(p.name) ? p.name : maskName(p.name)))
    }
    return out
}
