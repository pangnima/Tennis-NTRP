'use client'

import { FIELD_LABEL as labelCls, FIELD_READONLY as readonlyFieldCls } from '@/components/common/field-class'
import { NicknameField } from '@/components/auth/nickname-field'

type Props = {
    name: string
    nickname: string
    userId: string
    /** 닉네임 중복 동안 [저장하기]를 잠근다(U-3) — 온보딩 폼과 같은 관용구 */
    onNicknameTakenChange?: (taken: boolean) => void
}

/**
 * 프로필 설정의 신원 블록 — 이름(불가) · 닉네임(가능).
 * 아이디·이메일은 폼 밖의 「로그인 정보」 카드(`AccountLoginCard`)가 보인다 — 저장 버튼과 상관없는 값이다.
 */
export function ProfileIdentityFields({ name, nickname, userId, onNicknameTakenChange }: Props) {
    return (
        <div className="grid grid-cols-2 gap-3">
            <div>
                <p className={`${labelCls} flex items-center gap-1.5`}>
                    이름
                    <span className="normal-case tracking-normal font-normal text-muted-foreground">(변경 불가)</span>
                </p>
                {/* 이름은 변경 불가 — 표시만, 폼 전송 안 함 */}
                <div className={readonlyFieldCls}>{name}</div>
            </div>
            <NicknameField defaultValue={nickname} excludeUserId={userId} onTakenChange={onNicknameTakenChange} />
        </div>
    )
}
