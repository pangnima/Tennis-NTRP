/**
 * 소셜 provider의 브랜드 마크와 버튼 색 — **색이 우리 것이 아니다.**
 *
 * 이 hex들은 구글·카카오의 브랜드 가이드가 정한 값이라 테마·팔레트 교체 대상이 아니고, 시맨틱 토큰으로
 * 옮기면 도리어 남의 로고를 우리 색으로 칠하는 셈이 된다. 그래서 마크와 **브랜드색 버튼 면**만 이 파일로 떼어
 * `colors.test.ts`의 ALLOWLIST에 넣는다(`lib/og/brand.ts`와 같은 부류의 예외).
 * 구글 버튼은 우리 토큰(기본 outline)을 그대로 쓰고, 카카오 버튼만 가이드의 노랑 면을 입는다.
 *
 * `PROVIDER_BRAND`는 `SocialProviderId` 전부를 요구한다 — provider를 목록(`lib/auth/account-providers.ts`)에
 * 더하고 여기를 빠뜨리면 컴파일이 깨진다.
 */
import type { ReactNode } from 'react'

import type { SocialProviderId } from '@/lib/auth/account-providers'

const MARK_CLASS = 'size-4 shrink-0'

/** 구글 'G' — lucide-react에 없다 */
export function GoogleMark({ className = MARK_CLASS }: { className?: string }) {
    return (
        <svg viewBox="0 0 18 18" aria-hidden className={className}>
            <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
            <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
            <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z" />
            <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.46.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
        </svg>
    )
}

/** 카카오 말풍선 심볼 — 가이드: 심볼은 검정 */
export function KakaoMark({ className = MARK_CLASS }: { className?: string }) {
    return (
        <svg viewBox="0 0 18 18" aria-hidden className={className}>
            <path fill="#000000" d="M9 .6C4.03.6 0 3.71 0 7.55c0 2.39 1.56 4.5 3.93 5.75l-1 3.65c-.09.32.28.58.56.39l4.38-2.89c.37.04.74.06 1.13.06 4.97 0 9-3.11 9-6.96C18 3.71 13.97.6 9 .6Z" />
        </svg>
    )
}

type Brand = {
    mark: ReactNode
    /** 버튼에 덧입히는 클래스 — 비우면 우리 기본 버튼 모양 그대로 */
    buttonClassName?: string
}

/**
 * 카카오 로그인 디자인 가이드(12-25 원문 확인 — developers.kakao.com/docs/ko/kakaologin/design-guide):
 * 컨테이너 #FEE500 · 심볼 #000000 · 레이블 #000000 85% · 모서리 12px · 「규정에 벗어난 색상을 적용해서는 안 됩니다」.
 * 그래서 hover에도 면 색을 바꾸지 않고(눌림은 밝기로만), 모서리만 우리 버튼(6px)이 아니라 카드와 같은 14px(`rounded-lg` — 카카오 가이드의 12px에 가장 가까운 단계. 임의값은 지킴이가 막는다)이다.
 * 레이블은 가이드의 완성형 「카카오 로그인」(`SOCIAL_PROVIDERS`의 `buttonLabel`).
 */
export const PROVIDER_BRAND: Record<SocialProviderId, Brand> = {
    kakao: { mark: <KakaoMark />, buttonClassName: 'rounded-lg border-transparent bg-[#FEE500] text-[rgb(0_0_0/0.85)] hover:bg-[#FEE500] hover:brightness-95' },
    google: { mark: <GoogleMark /> },
}
