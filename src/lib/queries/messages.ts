import 'server-only'

import { cache } from 'react'

import type { Message, MessagePeer, MessageThread } from '@/lib/messages/message'
import { hostLabel, maskName } from '@/lib/profile/mask-name'
import { createClient } from '@/lib/supabase/server'

/** 상대의 표기 — 「닉네임(김*수)」. 가리는 곳은 서버다. 탈퇴한 회원은 익명화된 이름 그대로 */
function toPeer(id: string, name: string, nickname: string | null, image: string | null, deleted: boolean): MessagePeer {
    const nick = deleted ? '' : (nickname ?? '')
    return { id, label: deleted ? name : hostLabel(nick, maskName(name)), nickname: nick, profileImage: image ?? undefined, deleted }
}

/** 쪽지함에 세우는 상대 수 — RPC의 상한(0127). 기본값 50으로 부르면 51번째 상대부터 말없이 빠졌다(12-24) */
const THREADS_MAX = 200

/** 쪽지함 — 상대별 한 줄, 최근 대화부터. 내가 차단한 상대의 대화는 DB가 뺀다 */
export async function fetchMessageThreads(): Promise<MessageThread[]> {
    const supabase = await createClient()
    const { data } = await supabase.rpc('get_message_threads', { p_limit: THREADS_MAX })
    return (data ?? []).flatMap((row): MessageThread[] => row.last_at == null ? [] : [{
        peer: toPeer(row.peer_id, row.peer_name, row.peer_nickname, row.peer_image, row.peer_deleted),
        lastBody: row.last_body ?? '',
        lastAt: row.last_at,
        lastMine: row.last_mine,
        unread: row.unread,
    }])
}

/**
 * 셸의 점 — 안 읽은 쪽지가 있는가. 헤더(아바타의 점)와 사이드바(「쪽지」 줄의 점)가 함께 읽어 **요청당 한 번**(`cache()`)이다.
 */
export const fetchHasUnreadMessages = cache(async (): Promise<boolean> => {
    const supabase = await createClient()
    const { data } = await supabase.rpc('has_unread_messages')
    return data === true
})

/** 대화 상대 — 없는 회원이면 null. `messageOpen` = 상대가 쪽지를 받는가(꺼 두었으면 입력 칸 대신 안내) */
export async function fetchMessagePeer(peerId: string): Promise<(MessagePeer & { messageOpen: boolean }) | null> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('users').select('id, name, nickname, profile_image, deleted_at, message_policy').eq('id', peerId).maybeSingle()
    if (!data) return null
    return { ...toPeer(data.id, data.name, data.nickname, data.profile_image, data.deleted_at != null), messageOpen: data.message_policy !== 'none' }
}

/**
 * 한 상대와의 쪽지 — 최근 `limit`통을 오래된 순으로 + 전체 수. 대화가 아직 없으면 빈 목록.
 * 운영자가 숨긴 쪽지는 RLS가 받는 쪽에서 뺀다(보낸 사람에게는 「숨김」으로 남는다).
 *
 * `unread` = 내가 마지막으로 읽은 뒤에 받은 쪽지가 있나(`conversation_reads`) — 있으면 화면이 `ThreadReadMarker`를 올린다.
 * 12-17 3단계: 예 전에는 안 읽은 것이 없어도 대화를 열 때마다 읽음 액션이 돌았고, 그 액션이 전역 무효화 +
 * 클라이언트 다시 그리기를 겹쳐 화면을 3번 그렸다.
 */
export async function fetchConversation(viewerId: string, peerId: string, limit: number): Promise<{ messages: Message[]; total: number; unread: boolean }> {
    const supabase = await createClient()
    const [low, high] = viewerId < peerId ? [viewerId, peerId] : [peerId, viewerId]
    const { data: conversation } = await supabase
        .from('conversations').select('id').eq('user_low', low).eq('user_high', high).maybeSingle()
    if (!conversation) return { messages: [], total: 0, unread: false }
    const [{ data, count }, { data: readRow }] = await Promise.all([
        supabase
            .from('messages').select('id, sender_id, body, hidden_at, created_at', { count: 'exact' })
            .eq('conversation_id', conversation.id).order('created_at', { ascending: false }).limit(limit),
        supabase.from('conversation_reads').select('last_read_at')
            .eq('conversation_id', conversation.id).eq('user_id', viewerId).maybeSingle(),
    ])
    const rows = data ?? []
    const lastReadAt = readRow?.last_read_at ?? null
    const unread = lastReadAt === null
        ? rows.some((row) => row.sender_id !== viewerId)
        : rows.some((row) => row.sender_id !== viewerId && row.created_at > lastReadAt)
    const messages = rows.map((row): Message => ({
        id: row.id, body: row.body, mine: row.sender_id === viewerId, hidden: row.hidden_at != null, createdAt: row.created_at,
    }))
    return { messages: messages.reverse(), total: count ?? messages.length, unread }
}
