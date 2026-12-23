'use client'

import { notify } from '@/lib/feedback/notify'
import { useEffect, useActionState, useState } from 'react'
import { ActionButton } from '@/components/common/action-button'
import { FormError } from '@/components/common/form-error'
import { ProfileAvatarField } from '@/components/profile/profile-avatar-field'
import { ProfileReadonlyFields } from '@/components/profile/profile-readonly-fields'
import { RacketField } from '@/components/common/racket-field'
import { ProfileIdentityFields } from '@/components/profile/profile-identity-fields'
import { PhoneField } from '@/components/auth/phone-field'
import { updateProfileAction, type ProfileActionState } from '@/lib/actions/profile'
import { reachableState } from '@/lib/feedback/reachable'
import { StatsVisibilityField } from '@/components/profile/stats-visibility-field'
import { CARD_BASE } from '@/lib/design/tokens'

type ProfileData = {
    name: string
    nickname: string
    phone: string | null
    gender: string | null
    dominant_hand: string | null
    tennis_start_date: string | null
    ntrp: number | null
    racket_brand: string | null
    racket_model: string | null
    profile_image: string | null
    stats_hidden: boolean
}

type Props = {
    initialProfile: ProfileData
    /** 본인 행을 닉네임 중복으로 세지 않기 위해 NicknameField로 내려준다 */
    userId: string
}

export function ProfileSettingsForm({ initialProfile, userId }: Props) {
    const [state, formAction, isPending] = useActionState(
        // 끊긴 연결의 예외를 그 자리의 한 줄로(12-24) — 맨손으로 넘기면 오류 화면으로 넘어가 적던 칸 · 고른 사진이 사라진다
        (prev: ProfileActionState | null, formData: FormData) => reachableState(() => updateProfileAction(prev, formData)), null,
    )
    // 사진이 한계를 넘어 거절된 동안(F-15) — 필드가 input을 비우고 사유를 말한다
    const [avatarError, setAvatarError] = useState(false)
    // 닉네임 중복·휴대폰 형식 오류 동안 잠근다(U-3) — 눌러야 서버가 거절하던 것을 필드가 먼저 말한다
    const [nicknameTaken, setNicknameTaken] = useState(false)
    const [phoneInvalid, setPhoneInvalid] = useState(false)

    // 저장 성공의 재렌더는 액션이 한다(`refresh()` — 레이아웃 헤더 포함). 여기서는 알리기만(12-17 3단계)
    useEffect(() => {
        if (!state?.success) return
        notify.success('저장했습니다')
    }, [state])

    return (
        <form action={formAction} className={`${CARD_BASE} p-5 sm:p-6 space-y-5`}>
            <ProfileAvatarField currentImage={initialProfile.profile_image} nickname={initialProfile.nickname} onErrorChange={setAvatarError} />

            <ProfileIdentityFields
                name={initialProfile.name}
                nickname={initialProfile.nickname}
                userId={userId}
                onNicknameTakenChange={setNicknameTaken}
            />

            <PhoneField defaultValue={initialProfile.phone ?? ''} onInvalidChange={setPhoneInvalid} />

            {/* 가입 시 1회 입력한 테니스 정보 — 표시만, 폼 전송 안 함 */}
            <ProfileReadonlyFields
                gender={initialProfile.gender}
                dominantHand={initialProfile.dominant_hand}
                tennisStartDate={initialProfile.tennis_start_date}
                ntrp={initialProfile.ntrp}
            />

            {/* 주력 라켓 — 수정 가능 */}
            <RacketField initialBrand={initialProfile.racket_brand} initialModel={initialProfile.racket_model} />

            {/* 전적 통계 공개 여부 */}
            <StatsVisibilityField initialHidden={initialProfile.stats_hidden ?? false} />

            <FormError>{state?.error}</FormError>

            <ActionButton variant="solid" size="lg" type="submit" disabled={isPending || avatarError || nicknameTaken || phoneInvalid} className="w-full">
                {isPending ? '저장 중...' : '저장하기'}
            </ActionButton>
        </form>
    )
}
