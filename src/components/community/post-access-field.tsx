'use client'

import { fieldMessageClass } from '@/components/common/field-class'
import { FieldToggle } from '@/components/common/field-toggle'
import { PasswordField } from '@/components/common/password-field'
import { MATCH_PASSWORD_MAX, validateMatchPassword } from '@/lib/matches/password'

type Access = 'open' | 'secret'
const OPTIONS: { value: Access; label: string }[] = [
    { value: 'open', label: '공개' },
    { value: 'secret', label: '비밀글' },
]

/**
 * 글의 공개 범위 — 공개/비밀글. 글 설정이라 폼의 **위쪽**(말머리·제목 아래)에 선다.
 * 비밀번호는 여기서 받지 않는다 — 폼 맨 아래의 `PostPasswordField`가 받는다(그래서 비밀글일 때만 어디서 정하는지 한 줄로 알린다).
 */
export function PostAccessToggle({ secret, onChange }: { secret: boolean; onChange: (secret: boolean) => void }) {
    return (
        <div>
            <FieldToggle label="공개 범위" options={OPTIONS} value={secret ? 'secret' : 'open'} onChange={(v) => onChange(v === 'secret')} />
            {secret && <p className={fieldMessageClass()}>목록에는 제목만 보이고, 비밀번호를 넣은 회원만 읽습니다. 비밀번호는 맨 아래에서 정합니다.</p>}
        </div>
    )
}

type PasswordProps = {
    value: string
    onChange: (v: string) => void
    /** 이미 비밀글인 글을 고칠 때 — 비밀번호는 바꿀 때만 적는다 */
    optional?: boolean
}

/** 비밀글의 비밀번호 — 폼 맨 아래(내용 칸 다음). 매칭의 입장 비밀번호와 같은 규칙이다(4~20자) */
export function PostPasswordField({ value, onChange, optional = false }: PasswordProps) {
    const invalid = value ? validateMatchPassword(value) : null
    return (
        <PasswordField
            id="post-password" label={optional ? '새 비밀번호 (선택)' : '비밀번호 *'}
            autoComplete="new-password" maxLength={MATCH_PASSWORD_MAX} placeholder="4~20자, 공백 없이"
            value={value} onChange={(e) => onChange(e.target.value)}
            messageTone={invalid ? 'destructive' : 'muted'}
            message={invalid ?? (optional
                ? '비워 두면 지금 비밀번호를 그대로 씁니다. 바꾸면 이미 연 회원도 다시 넣어야 합니다.'
                : '읽을 회원에게 직접(쪽지로) 알려 주세요. 올린 뒤에는 다시 볼 수 없고 바꿀 수만 있습니다.')}
        />
    )
}
