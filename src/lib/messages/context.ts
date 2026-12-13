import 'server-only'

import { messageDraft } from '@/lib/messages/message'
import { displayMatchTitle } from '@/lib/matches/title'
import { fetchMatchById } from '@/lib/queries/matches'
import { createClient } from '@/lib/supabase/server'

/**
 * 글·매칭에서 넘어온 쪽지의 초안 — `?post=`·`?match=`의 제목을 **서버가 읽어** 만든다(주소에 글자를 싣지 않는다).
 * 그 글·매칭이 정말 상대의 것일 때만 채운다(남의 글 제목을 아무에게나 붙여 보내지 못하게).
 */
export async function fetchMessageDraft(peerId: string, context: { postId?: string; matchId?: string }): Promise<string> {
    if (context.matchId) {
        const match = await fetchMatchById(context.matchId)
        if (match && match.hostId === peerId) return messageDraft({ matchTitle: displayMatchTitle(match), matchPrivate: !match.isListed })
    }
    if (context.postId) {
        const supabase = await createClient()
        const { data } = await supabase.from('posts').select('title, is_secret, author_id').eq('id', context.postId).maybeSingle()
        if (data && data.author_id === peerId) return messageDraft({ postTitle: data.title, postSecret: data.is_secret })
    }
    return ''
}
