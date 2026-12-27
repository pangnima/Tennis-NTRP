'use client'

import { useActionState, useState } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { ConsentCheckbox } from '@/components/auth/consent-checkbox'
import { FormError } from '@/components/common/form-error'
import { SignupAccountSection } from '@/components/auth/signup-account-section'
import { signupAction } from '@/lib/actions/auth'

/**
 * 가입 **1단계 — 계정**(12-27, 오너 결정). 아이디 · 이메일 · 비밀번호와 동의만 받고 계정을 만든다 —
 * 프로필(사진 · 이름 · 닉네임 · 휴대폰 · 테니스 정보)은 2단계인 프로필 완성 화면(`/onboarding/profile`)이 받는다.
 * 전에는 한 장에 열네 칸이었다. 소셜 가입과 같은 길이 된다(소셜은 1단계가 소셜 로그인이다).
 *
 * next = 가입한 뒤 돌아갈 내부 경로(초대 링크 — 0108). 페이지가 `isSafeNext`로 거른 값만 넘긴다 — 2단계가 이어받는다.
 */
export function SignupForm({ next }: { next?: string }) {
    const [state, formAction, isPending] = useActionState(signupAction, null)
    // 제출을 잠그는 조건은 **화면만 보고는 알 수 없는 것**이다(중복·불일치).
    // 형식 오류는 필드가 그 자리에서 말하고 서버가 최종 판정한다.
    const [pwMismatch, setPwMismatch] = useState(false)
    // 초기값 true — 비밀번호 규칙(Week 60)은 빈 값부터 미충족이다
    const [pwWeak, setPwWeak] = useState(true)
    const [emailTaken, setEmailTaken] = useState(false)
    const [loginIdTaken, setLoginIdTaken] = useState(false)
    // 동의 체크도 state로 — 서버 거절 뒤 폼 리셋에 날아가지 않게(F-17)
    const [agreed, setAgreed] = useState(false)

    const blockers = [
        loginIdTaken && '아이디', emailTaken && '이메일', (pwWeak || pwMismatch) && '비밀번호',
    ].filter((v): v is string => Boolean(v))

    return (
        <form action={formAction} className="space-y-5">
            {next && <input type="hidden" name="next" value={next} />}

            {/* ── 계정 (아이디 = 로그인 ID · 이메일 = 복구 채널) ── */}
            <SignupAccountSection
                onMismatchChange={setPwMismatch}
                onWeakChange={setPwWeak}
                onEmailTakenChange={setEmailTaken}
                onLoginIdTakenChange={setLoginIdTaken}
            />

            {/* 동의는 계정을 만들 때 한 번 — 2단계는 다시 묻지 않는다. required로 두어 브라우저가 제출을 막는다. */}
            <ConsentCheckbox checked={agreed} onChange={setAgreed} />

            <FormError>{state?.error}</FormError>

            {/* 잠긴 이유가 화면 밖(위쪽 칸)에 있을 수 있다 — 버튼 바로 위에서 어느 칸인지 말한다 */}
            {blockers.length > 0 && (
                <p className="text-caption text-muted-foreground">확인이 필요한 칸: {blockers.join(' · ')}</p>
            )}

            <ActionButton
                variant="solid" size="lg"
                type="submit"
                disabled={isPending || pwMismatch || pwWeak || emailTaken || loginIdTaken}
                className="w-full mt-2"
            >
                {isPending ? '계정 만드는 중...' : '다음'}
            </ActionButton>
        </form>
    )
}
