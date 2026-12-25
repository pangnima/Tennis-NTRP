/**
 * 이 계정이 어떤 방법으로 로그인하는가 — 순수 판정.
 *
 * Supabase는 같은 사실을 두 자리에 담는다: `user.identities`(auth.identities의 투영)와
 * `user.app_metadata.providers`(GoTrue가 같은 행에서 파생). **둘 다 optional**이라 하나에만
 * 걸면 신호가 비었을 때 오판한다. 그래서 합집합으로 읽는다.
 *
 * ⚠ **모르면 "비밀번호 있음"으로 떨어진다.** 신호가 비었다고 기존 이메일 회원에게서 비밀번호
 * 변경을 빼앗으면 안 되기 때문이다 — 여기서는 fail-open이 안전한 방향이다.
 */

/** `auth.identities`에서 비밀번호를 쥔 identity의 provider 이름 */
export const PASSWORD_PROVIDER = 'email'

export type ProviderSignals = {
    /** `user.identities` */
    identities?: ReadonlyArray<{ provider: string }> | null
    /** `user.app_metadata.providers` */
    providers?: readonly string[] | null
}

export type SocialProviderId = 'kakao' | 'google'

export type SocialProvider = {
    id: SocialProviderId
    /** 문장에 넣는 이름 — 「구글 계정으로 가입했습니다」 */
    label: string
    /** 버튼 문구 */
    buttonLabel: string
    /** 로그인 버튼을 내보이고 액션이 받는가 — 꺼진 provider는 화면에도 액션에도 없다 */
    enabled: boolean
    /** provider가 주는 표시명이 실명인가 — 카카오는 닉네임이라 변경 불가인 「이름」 칸에 미리 채우지 않는다 */
    providesRealName: boolean
    /**
     * provider에 요청할 동의항목(공백 구분) — 적으면 Supabase의 기본 scope를 **통째로 갈아 끼운다**.
     * 카카오: Supabase는 늘 `account_email`까지 요청하는데 우리 앱은 이메일 동의항목이 없어(비즈 앱 전환 전) 카카오가
     * KOE205(invalid_scope)로 막는다. `scopes` 옵션은 기본값에 덧붙이기만 해서 뺄 수 없고, 인가 주소의 `scope` 쿼리만 덮어쓴다
     * (12-25 dev 실측 — `docs/social-login.md` §5). 이메일 동의항목을 켜는 날 `account_email`을 더한다.
     */
    scope?: string
}

/**
 * **소셜 provider 목록의 단일 출처**(12-01) — 버튼(`SocialLoginButtons`)·액션의 허용 검사(`signInWithOAuthAction`)·
 * 문장용 이름이 모두 여기서 읽는다. 순서가 곧 버튼 순서다(카카오가 먼저).
 *
 * ⚠ `enabled`는 코드 상수라 dev·prod가 함께 켜진다 — provider를 켜기 전에 **prod 대시보드의 설정**이 먼저다
 * (카카오는 12-25에 켰다 — ROADMAP 「카카오 붙이는 날」). 카카오 버튼 문구는 디자인 가이드의 허용 레이블 「카카오 로그인」이다. 마크와 버튼 색은 `components/auth/provider-marks.tsx`가 같은 id로 든다.
 */
export const SOCIAL_PROVIDERS: readonly SocialProvider[] = [
    { id: 'kakao', label: '카카오', buttonLabel: '카카오 로그인', enabled: true, providesRealName: false, scope: 'profile_nickname profile_image' },
    { id: 'google', label: '구글', buttonLabel: 'Google로 계속하기', enabled: true, providesRealName: true },
]

const findProvider = (id: unknown): SocialProvider | undefined => SOCIAL_PROVIDERS.find((p) => p.id === id)

/** 지금 로그인 버튼을 내보이는 provider — 목록 순서대로 */
export function enabledSocialProviders(): readonly SocialProvider[] {
    return SOCIAL_PROVIDERS.filter((p) => p.enabled)
}

/** 액션이 받아도 되는 provider인가 — 버튼이 없는 provider를 손으로 보낸 요청은 거절한다 */
export function isEnabledSocialProvider(id: unknown): id is SocialProviderId {
    return findProvider(id)?.enabled === true
}

/** 인가 주소에 덧붙일 쿼리 — scope를 갈아 끼우는 provider만(`SocialProvider.scope`). 없으면 undefined(Supabase 기본값 그대로) */
export function socialAuthQueryParams(id: SocialProviderId): { scope: string } | undefined {
    const scope = findProvider(id)?.scope
    return scope ? { scope } : undefined
}

/** 이 provider가 준 이름을 실명으로 믿어도 되는가. 모르는 provider면 false(비워 두고 직접 적게 한다) */
export function providesRealName(provider: string | null | undefined): boolean {
    return findProvider(provider)?.providesRealName === true
}

/** 두 신호를 합친 provider 목록(중복 제거). 둘 다 비면 빈 배열 = "모른다" */
export function authProviders(signals: ProviderSignals): string[] {
    const merged = [
        ...(signals.identities ?? []).map((i) => i.provider),
        ...(signals.providers ?? []),
    ].filter((p): p is string => typeof p === 'string' && p.length > 0)
    return [...new Set(merged)]
}

/**
 * 소셜 로그인이 **아이디(비밀번호) 계정에 붙었는가** — 소셜 콜백이 이 로그인을 거절할지 가른다(12-11, 오너 결정 B).
 *
 * 가입 때 이메일을 확인하지 않아 Supabase는 모든 이메일을 「확인됨」으로 둔다. 그래서 남의 이메일로 아이디 가입을 해 두면,
 * 그 이메일 주인의 구글 로그인이 그 계정에 **자동으로 합쳐진다**(Supabase 자동 연결 — 미확인 계정이면 비밀번호를 지우지만
 * 우리 계정은 모두 확인됨이다). 주인은 남이 만든 계정 안으로, 만든 사람은 아이디로 같은 계정에 들어온다.
 * 우리 서비스에는 두 로그인을 잇는 기능이 없으므로 「비밀번호 계정 + 소셜」은 정상 경로로 생기지 않는다 — 보이면 거절한다.
 *
 * ⚠ `hasPasswordIdentity`와 달리 **신호가 없으면 false**다(fail-open이 반대 방향 — 모르면 막지 않는다. 콜백 직후의
 * `getUser()`는 identities를 늘 싣는다).
 */
export function isSocialOnPasswordAccount(signals: ProviderSignals): boolean {
    const providers = authProviders(signals)
    return providers.includes(PASSWORD_PROVIDER) && providers.some((p) => p !== PASSWORD_PROVIDER)
}

/** 비밀번호로 로그인할 수 있는 계정인가. 신호가 없으면 true(위 fail-open 주석 참고) */
export function hasPasswordIdentity(signals: ProviderSignals): boolean {
    const providers = authProviders(signals)
    return providers.length === 0 || providers.includes(PASSWORD_PROVIDER)
}

/**
 * 문장 속에 넣을 provider 이름('구글'). 모르는 provider면 null.
 * 버튼 문안(`social-login-buttons.tsx`의 'Google로 계속하기')과 합치지 않는다 — 쓰임이 다르다.
 */
export function socialProviderLabel(signals: ProviderSignals): string | null {
    for (const provider of authProviders(signals)) {
        const label = providerLabel(provider)
        if (label) return label
    }
    return null
}

/** provider 식별자 하나의 표시명 — 아이디 찾기(0086)처럼 신호 없이 이름만 있을 때 */
export function providerLabel(provider: string): string | null {
    return findProvider(provider)?.label ?? null
}

export type KakaoIdentityLike = {
    provider: string
    id?: string | null
    identity_data?: Record<string, unknown> | null
}

/**
 * identity 목록에서 카카오 회원번호를 찾는다(순수). 없으면 null.
 * Supabase는 회원번호를 `identity_data.provider_id`·`sub`에 싣는다 — 숫자 글자만 받는다(다른 값을 카카오로 보내지 않게).
 */
export function kakaoUserIdOf(identities: readonly KakaoIdentityLike[] | null | undefined): string | null {
    const identity = (identities ?? []).find((i) => i.provider === 'kakao')
    if (!identity) return null
    const candidates = [identity.identity_data?.provider_id, identity.identity_data?.sub, identity.id]
    for (const value of candidates) {
        if (typeof value === 'string' && /^\d{1,20}$/.test(value)) return value
    }
    return null
}
