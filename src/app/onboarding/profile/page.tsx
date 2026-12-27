import { redirect } from 'next/navigation'
import { ActionButton } from '@/components/common/action-button'

import { createClient } from '@/lib/supabase/server'
import { PASSWORD_PROVIDER, providesRealName } from '@/lib/auth/account-providers'
import { isSafeNext } from '@/lib/auth/safe-next'
import { HOME_PATH } from '@/lib/nav-items'
import { needsProfileOnboarding, onboardingNicknameDefault } from '@/lib/profile/onboarding-gate'
import { logoutAction } from '@/lib/actions/auth'
import { ProfileOnboardingForm } from '@/components/onboarding/profile-onboarding-form'
import { BrandLogo } from '@/components/common/brand-logo'
import { TYPO } from '@/lib/design/tokens'

export const metadata = { title: '프로필 완성' }

type Props = { searchParams: Promise<{ next?: string }> }

/**
 * 가입 2단계 — 프로필 완성 화면. 소셜 가입자와 **아이디 가입자**(12-27 — 1단계 `/signup`은 계정만 만든다)가 함께 쓴다.
 *
 * **`(main)` 밖에 둔다.** 게이트가 그 레이아웃에 있어서 안에 두면 스스로를 리다이렉트해 루프가 된다.
 * ⚠ `/signup/...` 아래에도 둘 수 없다 — 미들웨어의 isAuthRoute가 로그인 상태를 튕겨낸다.
 * 비로그인 접근은 미들웨어가 막고(`/onboarding`은 보호 라우트), 이미 채운 사람은 아래에서 되돌린다.
 */
export default async function ProfileOnboardingPage({ searchParams }: Props) {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) redirect('/login')

    // 휴대폰 번호는 컬럼 권한으로 가려져 있어(0110) 본인 것도 RPC로 읽는다
    const [{ data: profile }, { data: account }] = await Promise.all([
        supabase
            .from('users')
            .select('name, nickname, profile_image, ntrp, racket_brand, racket_model')
            .eq('id', user.id)
            .single(),
        supabase.rpc('get_my_account').maybeSingle(),
    ])

    const { next } = await searchParams
    const safeNext = isSafeNext(next) ? next : undefined

    // 이미 채운 사람이 URL로 들어오면 할 일이 없다 — 게이트의 거울이다
    if (!needsProfileOnboarding(profile)) redirect(safeNext ?? HOME_PATH)

    // 아이디 가입자 — 1단계에서 동의했고(체크를 다시 그리지 않는다), 임시 닉네임은 이메일 앞부분이라 칸을 비워 직접 적게 한다
    const idSignup = user.app_metadata?.provider === PASSWORD_PROVIDER

    return (
        <div className="relative h-dvh overflow-y-auto bg-background text-foreground">
            <div className="min-h-full flex items-center justify-center px-6 py-10">
                <div className="w-full max-w-md">
                    <span className="inline-flex mb-10 text-foreground">
                        <BrandLogo size="md" />
                    </span>

                    <div className="mb-8">
                        <p className={TYPO.eyebrow}>2 / 2 프로필</p>
                        <h1 className={`${TYPO.h2} mt-2`}>프로필을 완성해 주세요</h1>
                        <p className="mt-1.5 text-body2 text-muted-foreground break-keep">
                            경기 통계와 티어에 쓰이는 정보입니다. 이름·성별·주력손·테니스 시작일·NTRP는 <b className="font-semibold text-foreground">한 번만 입력</b>하고 이후에는 바꿀 수 없습니다.
                        </p>
                    </div>

                    <ProfileOnboardingForm
                        next={safeNext}
                        // provider가 준 표시명이 실명일 때만 미리 채운다 — 카카오는 닉네임을 줘서, 그대로 두면 변경 불가인 이름으로 박힌다
                        defaultName={providesRealName(user.app_metadata?.provider) ? (profile?.name ?? '') : ''}
                        // 이메일 없는 계정(카카오)의 임시 닉네임은 계정 id 조각이다 — 그대로 보이지 않고 비운다
                        defaultNickname={idSignup ? '' : onboardingNicknameDefault(profile?.nickname, user.id)}
                        defaultProfileImage={profile?.profile_image ?? null}
                        defaultPhone={account?.phone ?? ''}
                        defaultRacket={{ brand: profile?.racket_brand ?? null, model: profile?.racket_model ?? null }}
                        userId={user.id}
                        consented={idSignup}
                    />

                    {/* 다른 계정으로 들어온 사람의 탈출구 — 이 화면에는 헤더가 없다 */}
                    <form action={logoutAction} className="mt-6 text-center">
                        <ActionButton type="submit" variant="ghost" size="sm">
                            다른 계정으로 로그인
                        </ActionButton>
                    </form>
                </div>
            </div>
        </div>
    )
}
