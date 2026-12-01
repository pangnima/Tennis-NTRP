'use client'

import { useActionState, useState } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { AvatarUploadField } from '@/components/auth/avatar-upload-field'
import { ConsentCheckbox } from '@/components/auth/consent-checkbox'
import { FormError } from '@/components/common/form-error'
import { NameField } from '@/components/auth/name-field'
import { NicknameField } from '@/components/auth/nickname-field'
import { NICKNAME_TAKEN_MESSAGE } from '@/lib/profile/nickname'
import { PhoneField } from '@/components/auth/phone-field'
import { SignupAccountSection } from '@/components/auth/signup-account-section'
import { SignupTennisSection } from '@/components/auth/signup-tennis-section'
import { signupAction } from '@/lib/actions/auth'

/** next = 가입한 뒤 돌아갈 내부 경로(초대 링크 — 0108). 페이지가 `isSafeNext`로 거른 값만 넘긴다 */
export function SignupForm({ next }: { next?: string }) {
    const [state, formAction, isPending] = useActionState(signupAction, null)
    // 제출을 잠그는 조건은 대개 **화면만 보고는 알 수 없는 것**이다(중복·불일치).
    // 형식 오류는 필드가 그 자리에서 말하고 서버가 최종 판정한다.
    // 예외는 테니스 정보 미선택 — 보이긴 하지만, 고르지 않으면 저장할 수 없는 값을 서버 왕복으로
    // 알릴 일은 아니다(섹션이 자기 자리에서 이유를 말한다).
    const [pwMismatch, setPwMismatch] = useState(false)
    // 초기값 true — 비밀번호 규칙(Week 60)은 빈 값부터 미충족이다(테니스 정보와 같은 이유)
    const [pwWeak, setPwWeak] = useState(true)
    const [emailTaken, setEmailTaken] = useState(false)
    const [loginIdTaken, setLoginIdTaken] = useState(false)
    const [nicknameTaken, setNicknameTaken] = useState(false)
    // 초기값 true — effect가 돌기 전 한 프레임이라도 열려 있으면 안 된다
    const [tennisMissing, setTennisMissing] = useState(true)
    // 사진이 한계를 넘어 거절된 동안(F-15) — 필드가 input을 비우고 사유를 말한다
    const [avatarError, setAvatarError] = useState(false)
    // 동의 체크도 state로 — 서버 거절 뒤 폼 리셋에 날아가지 않게(F-17)
    const [agreed, setAgreed] = useState(false)

    const blockers = [
        loginIdTaken && '아이디', emailTaken && '이메일', (pwWeak || pwMismatch) && '비밀번호',
        nicknameTaken && '닉네임', avatarError && '프로필 사진',
    ].filter((v): v is string => Boolean(v))

    return (
        <form action={formAction} className="space-y-5">
            {next && <input type="hidden" name="next" value={next} />}
            {/* ── 프로필 사진 ── */}
            <AvatarUploadField onErrorChange={setAvatarError} />

            <div className="h-px bg-border" />

            {/* ── 계정 (아이디 = 로그인 ID · 이메일 = 복구 채널) ── */}
            <SignupAccountSection
                onMismatchChange={setPwMismatch}
                onWeakChange={setPwWeak}
                onEmailTakenChange={setEmailTaken}
                onLoginIdTakenChange={setLoginIdTaken}
            />

            <div className="h-px bg-border" />

            {/* ── 프로필 ── */}
            <div className="grid grid-cols-2 gap-3 items-start">
                <NameField />
                <NicknameField onTakenChange={setNicknameTaken} serverError={state?.error === NICKNAME_TAKEN_MESSAGE ? state.error : null} />
            </div>

            <PhoneField />

            <div className="h-px bg-border" />

            {/* ── 테니스 정보 (성별·주력손·시작일·NTRP·라켓 — 가입 후 변경 불가) ── */}
            <SignupTennisSection onMissingChange={setTennisMissing} />

            {/* 휴대폰 번호를 받으므로 수집·이용 동의가 필요하다. required로 두어 브라우저가 제출을 막는다. */}
            <ConsentCheckbox checked={agreed} onChange={setAgreed} />

            {/* 닉네임 충돌은 필드가 자기 자리에서 말한다(F-18) — 여기 공통 줄까지 그리면 「사용 가능」과 「이미 사용 중」이 동시에 보인다 */}
            <FormError>{state?.error !== NICKNAME_TAKEN_MESSAGE ? state?.error : null}</FormError>

            {/* 잠긴 이유가 화면 밖(위쪽 칸)에 있을 수 있다 — 버튼 바로 위에서 어느 칸인지 말한다. 테니스 정보는 그 섹션이 말한다 */}
            {blockers.length > 0 && (
                <p className="text-caption text-muted-foreground">확인이 필요한 칸: {blockers.join(' · ')}</p>
            )}

            <ActionButton
                variant="solid" size="lg"
                type="submit"
                disabled={isPending || pwMismatch || pwWeak || emailTaken || loginIdTaken || nicknameTaken || tennisMissing || avatarError}
                className="w-full mt-2"
            >
                {isPending ? '가입 중...' : '회원가입'}
            </ActionButton>
        </form>
    )
}
