import { Link } from '@/components/common/app-link'

import { TEXT_LINK, TYPO } from '@/lib/design/tokens'
import { messageHref } from '@/lib/messages/message'
import { cn } from '@/lib/utils'

/**
 * 「○○에게 쪽지로 묻기」 — 비밀번호를 모를 때의 다음 걸음(비밀글의 글쓴이 · 비공개 매칭의 호스트).
 * 대화 화면이 그 글·매칭의 제목으로 입력 칸의 초안을 채운다.
 */
export function AskByMessage({ userId, who, context }: { userId: string; who: string; context: { postId?: string; matchId?: string } }) {
    return (
        <p className={cn(TYPO.body2Muted, 'break-keep')}>
            비밀번호를 모르면 <Link href={messageHref(userId, context)} className={TEXT_LINK}>{who}에게 쪽지로 묻기</Link>
        </p>
    )
}
