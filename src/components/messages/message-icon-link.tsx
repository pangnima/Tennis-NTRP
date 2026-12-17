import { Link } from '@/components/common/app-link'
import { Mail } from 'lucide-react'

import { MESSAGES_PATH, NAV_LABEL } from '@/lib/nav-items'

/**
 * 헤더의 쪽지 아이콘(종 왼쪽) — 안 읽은 쪽지가 있으면 **점**(숫자는 세지 않는다: 몇 통인지보다 왔는지가 먼저다. 수는 쪽지함이 말한다).
 * 종과 같은 모양·누름 영역.
 */
export function MessageIconLink({ unread }: { unread: boolean }) {
    return (
        <Link
            href={MESSAGES_PATH} aria-label={unread ? `${NAV_LABEL.messages} · 안 읽은 쪽지 있음` : NAV_LABEL.messages}
            className="relative inline-flex p-2 rounded-md pointer-coarse:after:absolute pointer-coarse:after:-inset-1 pointer-coarse:after:content-[''] text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
            <Mail className="size-5" />
            {unread && <span className="absolute top-1 right-1 size-2.5 rounded-full bg-spot-solid" aria-hidden />}
        </Link>
    )
}
