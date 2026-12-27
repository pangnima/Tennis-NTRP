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
import { SignupTennisSection } from '@/components/auth/signup-tennis-section'
import { completeProfileAction } from '@/lib/actions/onboarding'

type Props = {
    /** 로그인 전 가려던 곳 — 완성 후 그리로 보낸다(초대 링크로 들어와 소셜로 가입한 경우) */
    next?: string
    /** 트리거가 provider 표시명에서 넣은 이름 — 여기서 한 번 고칠 수 있다 */
    defaultName: string
    /** 트리거가 만든 임시 닉네임 — 사용자가 고쳐 쓰도록 미리 채운다 */
    defaultNickname: string
    /** provider가 준 사진 — 손대지 않으면 그대로 유지된다 */
    defaultProfileImage: string | null
    /** 자기 행을 중복으로 세지 않기 위해 */
    userId: string
    /** 이미 있는 값은 미리 채운다(U-2) — 완성 액션이 무조건 update하므로 비워 두면 null로 덮어쓴다 */
    defaultPhone?: string
    defaultRacket?: { brand: string | null; model: string | null }
    /** 가입 1단계에서 이미 동의한 계정(아이디 가입) — 동의 체크를 다시 그리지 않는다(12-27) */
    consented?: boolean
}

/**
 * 가입 2단계 — 프로필 완성 폼. 소셜 가입자와 아이디 가입자가 같은 폼을 쓴다(12-27).
 *
 * 칸은 `components/auth`의 조각(`AvatarUploadField`·`NameField`·`NicknameField`·`PhoneField`·`SignupTennisSection`)이다 —
 * 테니스 섹션은 상태와 hidden input을 자체 소유해 부모가 값을 알 필요가 없다.
 *
 * 취소 버튼은 두지 않는다 — 여기는 되돌아갈 곳이 없는 한 방향 화면이다(`FormActions`가 아니라
 * 가입 폼과 같은 전폭 버튼을 쓰는 이유). 대신 다른 계정으로 들어온 사람을 위해 로그아웃을 남긴다.
 */
export function ProfileOnboardingForm({ next, defaultName, defaultNickname, defaultProfileImage, userId, defaultPhone = '', defaultRacket, consented = false }: Props) {
    const [state, formAction, isPending] = useActionState(completeProfileAction, null)
    const [nicknameTaken, setNicknameTaken] = useState(false)
    // 초기값 true — effect가 돌기 전 한 프레임이라도 열려 있으면 안 된다
    const [tennisMissing, setTennisMissing] = useState(true)
    const [avatarError, setAvatarError] = useState(false)
    const [agreed, setAgreed] = useState(false)
    // 휴대폰 형식이 틀린 동안 잠근다 — 내 정보 화면과 같게(전에는 여기만 안 잠겼다)
    const [phoneInvalid, setPhoneInvalid] = useState(false)

    return (
        <form action={formAction} className="space-y-5">
            {next && <input type="hidden" name="next" value={next} />}

            {/* ── 프로필 사진 ── provider 사진을 지키되 바꿀 수도 있게 */}
            <AvatarUploadField initialImage={defaultProfileImage} onErrorChange={setAvatarError} />

            <div className="h-px bg-border" />

            {/* ── 프로필 ── 이름은 트리거가 provider 표시명에서 넣은 값이라 여기서 한 번 고칠 수 있다 */}
            <div className="grid grid-cols-2 gap-3 items-start">
                <NameField defaultValue={defaultName} />
                <NicknameField
                    defaultValue={defaultNickname}
                    excludeUserId={userId}
                    onTakenChange={setNicknameTaken}
                    serverError={state?.error === NICKNAME_TAKEN_MESSAGE ? state.error : null}
                />
            </div>

            <PhoneField defaultValue={defaultPhone} onInvalidChange={setPhoneInvalid} />

            <div className="h-px bg-border" />

            <SignupTennisSection onMissingChange={setTennisMissing} initialRacket={defaultRacket} />

            {/* 동의는 한 번 — 아이디 가입자는 1단계에서 했다. 소셜 가입자는 여기가 그 자리다(수집하는 정보는 같다) */}
            {!consented && <ConsentCheckbox checked={agreed} onChange={setAgreed} />}

            {/* 닉네임 충돌은 필드가 자기 자리에서 말한다(F-18) — 여기 공통 줄까지 그리면 「사용 가능」과 「이미 사용 중」이 동시에 보인다 */}
            <FormError>{state?.error !== NICKNAME_TAKEN_MESSAGE ? state?.error : null}</FormError>

            {/* 계정은 이미 있다 — 「회원가입」이 아니라 가입을 끝내는 버튼이다 */}
            <ActionButton
                variant="solid" size="lg"
                type="submit"
                disabled={isPending || nicknameTaken || tennisMissing || avatarError || phoneInvalid}
                className="w-full mt-2"
            >
                {isPending ? '저장 중...' : '가입 완료'}
            </ActionButton>
        </form>
    )
}
