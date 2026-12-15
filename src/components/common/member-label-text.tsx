import { splitMemberLabel } from '@/lib/profile/mask-name'
import { cn } from '@/lib/utils'

/**
 * 회원 이름 글자 — 「닉네임(김*수)」. 자리가 모자라면 **닉네임이 먼저 줄어들고** 「(김*수)」는 남는다.
 * 라벨은 서버가 만든 것(`memberLabel`)을 받는다 — 이 조각은 가리지 않는다.
 */
export function MemberLabelText({ label, className }: { label: string; className?: string }) {
    const { head, tail } = splitMemberLabel(label)
    return (
        <span className={cn('inline-flex min-w-0 max-w-full', className)}>
            <span className="min-w-0 truncate">{head}</span>
            {tail && <span className="shrink-0">{tail}</span>}
        </span>
    )
}
