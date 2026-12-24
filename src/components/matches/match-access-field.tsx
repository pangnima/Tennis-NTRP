'use client'

import { useState } from 'react'
import { FIELD_LABEL, fieldClass } from '@/components/common/field-class'
import { Eye, EyeOff } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { FieldToggle } from '@/components/common/field-toggle'
import { TYPO } from '@/lib/design/tokens'
import { MATCH_PASSWORD_MAX, validateMatchPassword } from '@/lib/matches/password'
import { cn } from '@/lib/utils'

/** `club` = 「클럽 회원만」(0152) — 클럽 매칭을 만들 때만 고른다. 저장되는 모양은 공개 매칭 + `club_only`다 */
export type MatchAccess = 'public' | 'private' | 'club'
type Option = { value: MatchAccess; label: string }

const OPTIONS: Option[] = [
    { value: 'public', label: '공개' },
    { value: 'private', label: '비공개' },
]
/** 클럽 매칭 — 「클럽 회원만」이 기본이다. 비공개(비밀번호)는 없다: 클럽 매칭은 클럽 회원에게 열어 두는 매칭이다 */
const CLUB_OPTIONS: Option[] = [
    { value: 'club', label: '클럽 회원만' },
    { value: 'public', label: '전체 공개' },
]
const HINT: Record<MatchAccess, string> = {
    public: '누구나 목록에서 보고 참가를 신청합니다. 호스트가 승인한 회원만 참가자가 됩니다.',
    private: '목록에 자물쇠로 보이고, 비밀번호를 아는 회원만 바로 들어옵니다. 초대 링크로 와도 들어옵니다.',
    club: '클럽 회원에게만 보이고, 클럽 회원은 신청 없이 바로 참가합니다. 호스트가 초대한 사람은 클럽 밖에서도 들어옵니다.',
}
/** 클럽 매칭을 「전체 공개」로 열 때 — 보통 공개 매칭과 같다는 것을 말해 둔다 */
const CLUB_PUBLIC_HINT = '누구나 목록에서 보고 참가를 신청합니다. 클럽 회원도 호스트의 승인을 거칩니다.'
/** 「클럽 회원만」 매칭의 수정 화면 — 바꿀 수 없다(DB `club_match_listed`) */
const CLUB_FIXED_HINT = '「클럽 회원만」 매칭은 만든 뒤에 공개 범위를 바꿀 수 없습니다.'

/** 클럽 매칭의 공개 범위(0152) — `fixed`면 고를 수 없다(「클럽 회원만」 매칭의 수정) */
export type MatchAccessClub = { fixed?: boolean }

type Props = {
    access: MatchAccess
    onAccessChange: (v: MatchAccess) => void
    password: string
    onPasswordChange: (v: string) => void
    /** 수정 화면에서 이미 비공개인 매칭 — 비밀번호는 바꿀 때만 적는다(비우면 지금 것을 그대로) */
    passwordOptional?: boolean
    /** 있으면 클럽 매칭 — 선택지가 「클럽 회원만 │ 전체 공개」로 바뀐다 */
    club?: MatchAccessClub
}

/** 공개/비공개 선택 + 비공개 매칭의 비밀번호 — 매칭 만들기·수정의 「누구와」 카드 맨 위. 클럽 매칭이면 「클럽 회원만 │ 전체 공개」(0152) */
export function MatchAccessField({ access, onAccessChange, password, onPasswordChange, passwordOptional = false, club }: Props) {
    const [shown, setShown] = useState(false)
    const invalid = password ? validateMatchPassword(password) : null
    const hint = club?.fixed ? CLUB_FIXED_HINT : club && access === 'public' ? CLUB_PUBLIC_HINT : HINT[access]

    return (
        <div className="space-y-3">
            <FieldToggle label="공개 범위" required options={club ? CLUB_OPTIONS : OPTIONS} value={access} onChange={onAccessChange} disabled={club?.fixed} />
            <p className={cn(TYPO.body2Muted, 'break-keep')}>{hint}</p>
            {access === 'private' && (
                <div>
                    <label htmlFor="match-password" className={FIELD_LABEL}>{passwordOptional ? '새 입장 비밀번호 (선택)' : '입장 비밀번호 *'}</label>
                    <div className="flex items-center gap-2">
                        <input
                            id="match-password"
                            type={shown ? 'text' : 'password'}
                            autoComplete="new-password"
                            maxLength={MATCH_PASSWORD_MAX}
                            placeholder="4~20자, 공백 없이"
                            value={password}
                            onChange={(e) => onPasswordChange(e.target.value)}
                            className={fieldClass()}
                        />
                        <ActionButton size="lg" variant="ghost" square aria-label={shown ? '비밀번호 숨기기' : '비밀번호 보기'} onClick={() => setShown((v) => !v)}>
                            {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                        </ActionButton>
                    </div>
                    <p className={cn(TYPO.caption, 'mt-1.5 break-keep', invalid && 'text-destructive')}>
                        {invalid ?? (passwordOptional
                            ? '비워 두면 지금 비밀번호를 그대로 씁니다. 바꾸면 새 비밀번호를 참가할 회원에게 알려 주세요.'
                            : '참가할 회원에게 직접 알려 주세요. 만든 뒤에는 다시 볼 수 없고 바꿀 수만 있습니다.')}
                    </p>
                </div>
            )}
        </div>
    )
}
