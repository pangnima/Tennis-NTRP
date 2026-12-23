'use client'

import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { Field, fieldMessageId } from '@/components/common/field'
import { fieldClass } from '@/components/common/field-class'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className' | 'type'> & {
    id: string
    label: ReactNode
    /** 칸 아래 한 줄 — 도움말·불일치 등 */
    message?: ReactNode
    messageTone?: 'muted' | 'destructive'
    /** 라벨 오른쪽 슬롯 */
    labelAside?: ReactNode
    wrapperClassName?: string
}

/**
 * 비밀번호 칸 — 라벨 + 칸 + **보기 토글**(12-01). 로그인·가입·재설정·비밀번호 변경·이메일 변경·탈퇴가 함께 쓴다
 * (그전에는 토글이 로그인·재설정에만, 구현도 두 벌이었다). 입력 속성은 그대로 통과시킨다 — controlled/uncontrolled 모두.
 */
export function PasswordField({ id, label, message, messageTone = 'muted', labelAside, wrapperClassName, ...input }: Props) {
    const [shown, setShown] = useState(false)
    return (
        <Field id={id} label={label} aside={labelAside} message={message} tone={messageTone} className={wrapperClassName}>
            <div className="relative">
                <input id={id} aria-describedby={id && message ? fieldMessageId(id) : undefined} type={shown ? 'text' : 'password'} className={fieldClass({ className: 'pr-11' })} {...input} />
                <button
                    type="button"
                    onClick={() => setShown((v) => !v)}
                    aria-label={shown ? '비밀번호 숨기기' : '비밀번호 표시'}
                    aria-pressed={shown}
                    className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
                >
                    {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                </button>
            </div>
        </Field>
    )
}
