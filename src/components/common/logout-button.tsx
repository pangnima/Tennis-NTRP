'use client'

import { useFormStatus } from 'react-dom'

import { ActionButton } from '@/components/common/action-button'
import type { ActionSize, ActionVariant } from '@/components/common/action-button-class'

type Props = {
    size?: ActionSize
    variant?: ActionVariant
    className?: string
    /** 아이콘 — 있으면 글자 앞에 선다(헤더·서랍은 아이콘을 쓴다) */
    icon?: React.ReactNode
}

/**
 * 로그아웃 폼의 제출 버튼 — 액션이 도는 동안 「로그아웃 중...」으로 바뀌고 스스로 잠긴다.
 *
 * 12-15: 384px 모바일 폭에서 「내 정보」 맨 아래 [로그아웃]을 눌러도 화면이 그대로여서 **안 눌린다**고 읽혔다.
 * 재어 보니 가림은 아니었다 — 버튼은 하단 탭·테니스공에 가리지 않고 그 자리에서 눌렸고(`elementFromPoint`),
 * 액션이 세션·푸시 구독을 정리한 뒤 리다이렉트하는 데 프리뷰에서 5~20초가 걸리는 동안 **화면이 아무 말도
 * 하지 않았던 것**이 원인이었다(손가락이 두 번, 세 번 갔다). 그래서 다른 액션 버튼들과 같은 규칙
 * (「승인 중...」·「로그인 중...」)을 여기에도 둔다 — 눌렀다는 것을 화면이 먼저 말하고, 두 번 눌러 두 번
 * 요청하지 않도록 잠근다.
 *
 * `useFormStatus`는 `<form action={logoutAction}>`의 **자식**이어야 읽힌다 — 서버 컴포넌트(페이지)가 폼을
 * 그리고 이 버튼만 클라이언트로 두는 구성이다. 세 자리(내 정보 카드 · PC 헤더 · 모바일 서랍)가 같이 쓴다.
 */
export function LogoutButton({ size = 'sm', variant = 'outline', className, icon }: Props) {
    const { pending } = useFormStatus()
    return (
        <ActionButton type="submit" size={size} variant={variant} className={className} disabled={pending} aria-busy={pending}>
            {icon}
            {pending ? '로그아웃 중...' : '로그아웃'}
        </ActionButton>
    )
}
