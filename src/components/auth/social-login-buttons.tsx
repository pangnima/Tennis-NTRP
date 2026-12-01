import { signInWithOAuthAction } from '@/lib/actions/auth'
import { PROVIDER_BRAND } from '@/components/auth/provider-marks'
import { ActionButton } from '@/components/common/action-button'
import { Notice } from '@/components/common/notice'
import { enabledSocialProviders, type SocialProviderId } from '@/lib/auth/account-providers'
import { kakaoTalkExternalUrl, type InAppBrowser } from '@/lib/auth/in-app-browser'
import { TEXT_LINK } from '@/lib/design/tokens'

type Props = {
    /**
     * 로그인 전 가려던 내부 경로. 폼 안 hidden input에만 있던 것을 여기로도 내린다 —
     * 초대 링크로 들어온 사람이 소셜로 로그인하면 원래 가려던 곳을 잃고 있었다.
     */
    next?: string
    /** 이 provider의 버튼만 — 아이디 찾기가 「구글 계정으로 가입했습니다」 뒤에 그 버튼만 보인다 */
    only?: string
    /** 앱 안 브라우저 — 페이지(서버)가 User-Agent에서 판정해 내린다(`lib/auth/in-app-browser.ts`) */
    inApp?: InAppBrowser | null
    /** 지금 화면의 전체 주소 — 카카오톡의 [다른 브라우저로 열기]가 쓴다 */
    currentUrl?: string
}

/** 구글이 앱 안 브라우저의 로그인을 막는다 — 눌러도 오류 화면만 나오는 버튼을 두지 않는다 */
const BLOCKED_IN_APP: ReadonlySet<SocialProviderId> = new Set(['google'])

/**
 * 소셜 로그인 버튼 — 목록은 `lib/auth/account-providers.ts`의 `SOCIAL_PROVIDERS`(켜진 것만, 그 순서대로),
 * 마크와 브랜드색은 `provider-marks.tsx`. Server Action에 폼으로 제출하므로 훅이 없다('use client' 불필요).
 */
export function SocialLoginButtons({ next, only, inApp, currentUrl }: Props) {
    const providers = enabledSocialProviders().filter((p) => !only || p.id === only)
    if (providers.length === 0) return null
    return (
        <div className="grid gap-3">
            {providers.map((provider) => inApp && BLOCKED_IN_APP.has(provider.id) ? (
                <Notice key={provider.id} variant="inline" tone="muted">
                    {provider.label} 로그인은 이 앱 안의 브라우저에서는 열리지 않습니다.{' '}
                    {inApp === 'kakaotalk' && currentUrl
                        ? <a href={kakaoTalkExternalUrl(currentUrl)} className={TEXT_LINK}>다른 브라우저로 열기</a>
                        : 'Safari나 Chrome에서 이 주소를 열어 주세요.'}
                </Notice>
            ) : (
                <form key={provider.id} action={signInWithOAuthAction}>
                    <input type="hidden" name="provider" value={provider.id} />
                    {next && <input type="hidden" name="next" value={next} />}
                    <ActionButton type="submit" size="lg" className={`w-full gap-2 ${PROVIDER_BRAND[provider.id].buttonClassName ?? ''}`}>
                        {PROVIDER_BRAND[provider.id].mark}
                        {provider.buttonLabel}
                    </ActionButton>
                </form>
            ))}
        </div>
    )
}
