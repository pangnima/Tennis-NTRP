import Link from 'next/link'
import { redirect } from 'next/navigation'

import { ResetPasswordForm } from '@/components/auth/reset-password-form'
import { BrandLogo } from '@/components/common/brand-logo'
import { recoveryState } from '@/lib/auth/recovery-guard'
import { createClient } from '@/lib/supabase/server'

const SETTINGS_PATH = '/profile/settings'

/**
 * 새 비밀번호 설정 — **재설정 메일 링크(`/auth/confirm`)로 들어온 세션만** 연다(11-30).
 * 세션이 없으면 비밀번호 찾기로, 평소 로그인 세션이면 내 정보(현재 비밀번호를 확인하는 변경 폼)로 보낸다.
 * 같은 링크가 「아이디 찾기 메일」이기도 해서, 메일함을 확인한 사람에게 전체 아이디를 여기서 보여 준다.
 */
export default async function ResetPasswordPage() {
    const supabase = await createClient()
    const state = await recoveryState(supabase)
    if (state === 'none') redirect('/forgot-password')
    if (state === 'normal') redirect(SETTINGS_PATH)

    const { data: account } = await supabase.rpc('get_my_account').maybeSingle()
    const loginId = account?.login_id ?? null

    return (
        <div className="h-full overflow-y-auto">
            <div className="min-h-full flex items-center justify-center px-6 py-10">
                <div className="w-full max-w-sm">
                    <Link href="/" className="inline-flex mb-10 text-foreground">
                        <BrandLogo size="md" />
                    </Link>

                    <div className="mb-8">
                        <h1 className="text-h2 font-bold text-foreground">새 비밀번호 설정</h1>
                        <p className="mt-1.5 text-body2 text-muted-foreground">
                            새로 사용할 비밀번호를 입력해 주세요.
                        </p>
                    </div>

                    {loginId && (
                        <p className="mb-6 rounded-md border border-border bg-muted/40 px-4 py-3 text-body text-foreground break-keep">
                            회원님의 아이디는 <span className="font-semibold">{loginId}</span> 입니다.
                        </p>
                    )}

                    <ResetPasswordForm />
                </div>
            </div>
        </div>
    )
}
