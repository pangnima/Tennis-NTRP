/**
 * 쪽지(0127) — 상대별로 묶인 1:1 글. 실시간이 아니다(화면을 그릴 때 읽는다 — 새 쪽지는 알림과 헤더의 점으로 안다).
 * 지우기는 없다(차단·신고로만 막는다). DB `send_message`의 거울.
 */
export const MESSAGE_MAX = 1000
/** 대화 화면이 처음 그리는 쪽지 수 — [이전 쪽지 더 보기]가 이만큼씩 늘린다(`?n=`) */
export const MESSAGES_PAGE = 50
/** 답장을 받기 전에 이어 보낼 수 있는 수 — DB `message_awaiting_reply`의 거울 */
export const MESSAGES_BEFORE_REPLY = 3

/** 대화 상대 — `label`은 서버가 가린 「닉네임(김*수)」(함께 친 적 없는 사람도 닿는 자리다) */
export type MessagePeer = { id: string; label: string; nickname: string; profileImage?: string; deleted: boolean }

export type MessageThread = { peer: MessagePeer; lastBody: string; lastAt: string; lastMine: boolean; unread: boolean }

export type Message = { id: string; body: string; mine: boolean; hidden: boolean; createdAt: string }

/** 틀리면 이유, 맞으면 null */
export function validateMessage(value: string): string | null {
    const v = value.trim()
    if (v.length === 0) return '쪽지를 적어 주세요.'
    if (v.length > MESSAGE_MAX) return `쪽지는 ${MESSAGE_MAX.toLocaleString('ko-KR')}자까지 적을 수 있습니다.`
    return null
}

/** 쪽지를 보낼 주소 — 글·매칭에서 넘어오면 그 맥락을 싣는다(대화 화면이 입력 칸의 초안으로 바꾼다) */
export function messageHref(userId: string, context?: { postId?: string; matchId?: string }): string {
    const params = new URLSearchParams()
    if (context?.postId) params.set('post', context.postId)
    if (context?.matchId) params.set('match', context.matchId)
    const query = params.toString()
    return query ? `/messages/${userId}?${query}` : `/messages/${userId}`
}

/**
 * 입력 칸의 초안 — 어디서 넘어왔는지 첫 줄에 적어 둔다(받는 사람이 무슨 글·매칭 이야기인지 안다).
 * 보내기 전에 고칠 수 있는 **글자**일 뿐이다(쪽지에 따로 맥락을 저장하지 않는다).
 */
export function messageDraft(context: { postTitle?: string; postSecret?: boolean; matchTitle?: string; matchPrivate?: boolean }): string {
    if (context.matchTitle) {
        return context.matchPrivate
            ? `「${context.matchTitle}」 매칭에 참가하고 싶습니다. 비밀번호를 알려 주실 수 있을까요?`
            : `「${context.matchTitle}」 매칭 보고 연락드립니다. `
    }
    if (context.postTitle) {
        return context.postSecret
            ? `「${context.postTitle}」 글을 읽고 싶습니다. 비밀번호를 알려 주실 수 있을까요?`
            : `「${context.postTitle}」 글 보고 연락드립니다. `
    }
    return ''
}
