'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { fieldClass } from '@/components/common/field-class'
import { FieldToggle } from '@/components/common/field-toggle'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { FormSectionCard } from '@/components/common/form-section-card'
import { useNavigate } from '@/components/common/navigation-feedback'
import { TextField } from '@/components/common/text-field'
import { useRequestKey } from '@/components/common/use-request-key'
import { createClubAction, updateClubAction } from '@/lib/actions/clubs'
import { CLUB_INTRO_MAX, CLUB_NAME_MAX, CLUB_NAME_MIN, CLUBS_PATH, clubHref, validateClubInput, type ClubInput } from '@/lib/clubs/club'
import { CLUB_REGIONS, type ClubRegion } from '@/lib/clubs/regions'
import { TYPO } from '@/lib/design/tokens'
import { reachable } from '@/lib/feedback/reachable'
import { cn } from '@/lib/utils'

type Access = 'listed' | 'unlisted'
const ACCESS_OPTIONS: { value: Access; label: string }[] = [
    { value: 'listed', label: '공개' },
    { value: 'unlisted', label: '비공개' },
]
const ACCESS_HINT: Record<Access, string> = {
    listed: '클럽 찾기에 보이고, 회원 누구나 가입을 신청합니다. 클럽장 · 운영진이 승인한 사람만 클럽 회원이 됩니다.',
    unlisted: '클럽 찾기에 보이지 않습니다. 초대 링크를 받은 회원만 들어옵니다.',
}
const REGION_OPTIONS = CLUB_REGIONS.map((r) => ({ value: r.key, label: r.label }))

export type ClubFormValues = { name: string; intro: string; region: ClubRegion | ''; listed: boolean }

/**
 * 클럽 만들기 · 수정 — 전체 화면 한 장: 이름 · 소개 · 지역 · 공개 여부. 만든 사람이 클럽장이 된다.
 * 만들기에는 요청 키가 붙는다 — 응답만 끊긴 [클럽 만들기]를 다시 눌러도 「이미 쓰는 이름」이 아니라 처음 만든 클럽으로 간다.
 * 칸은 전부 controlled라 서버 오류 뒤에도 남는다.
 */
export function ClubForm({ initial, clubId }: { initial: ClubFormValues; clubId?: string }) {
    const router = useRouter()
    const navigate = useNavigate()
    const once = useRequestKey()
    const [values, setValues] = useState<ClubFormValues>(initial)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const set = (patch: Partial<ClubFormValues>) => { setValues((prev) => ({ ...prev, ...patch })); setError(null) }
    const access: Access = values.listed ? 'listed' : 'unlisted'

    function submit() {
        const input: ClubInput = { ...values }
        const invalid = validateClubInput(input)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            if (clubId) {
                const result = await reachable(() => updateClubAction(clubId, input))
                if (result.error) return setError(result.error)
                return router.push(clubHref(clubId))
            }
            const result = await reachable(() => createClubAction(input, once.keyFor(JSON.stringify(input))))
            once.settle(result.error)
            if (result.error) return setError(result.error)
            router.push('clubId' in result && result.clubId ? clubHref(result.clubId) : CLUBS_PATH)
        })
    }

    return (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <FormSectionCard title="클럽" contentClassName="space-y-5">
                <TextField
                    id="club-name" label="클럽 이름 *" value={values.name} maxLength={CLUB_NAME_MAX}
                    onChange={(e) => set({ name: e.target.value })} placeholder="예: 양재 새벽 테니스"
                    message={`${CLUB_NAME_MIN}~${CLUB_NAME_MAX}자 · 다른 클럽과 같은 이름은 쓸 수 없습니다`}
                />
                <Field label="지역" required>
                    <EnumSelect value={values.region} options={REGION_OPTIONS} ariaLabel="지역" placeholder="주로 치는 지역" onValueChange={(region) => set({ region })} />
                </Field>
                <Field id="club-intro" label="소개" optional message={`${values.intro.length}/${CLUB_INTRO_MAX}자 · 클럽 찾기와 초대 링크에 보입니다`}>
                    <textarea
                        id="club-intro" rows={4} value={values.intro} maxLength={CLUB_INTRO_MAX}
                        onChange={(e) => set({ intro: e.target.value })} placeholder="언제 · 어디서 · 어떤 분들과 치는지 적어 주세요"
                        className={fieldClass({ multiline: true })}
                    />
                </Field>
            </FormSectionCard>
            <FormSectionCard title="가입" contentClassName="space-y-3">
                <FieldToggle label="공개 범위" required options={ACCESS_OPTIONS} value={access} onChange={(next) => set({ listed: next === 'listed' })} />
                <p className={cn(TYPO.body2Muted, 'break-keep')}>{ACCESS_HINT[access]}</p>
                {clubId && initial.listed && !values.listed && (
                    <p className={cn(TYPO.body2, 'break-keep')}>비공개로 바꾸면 승인을 기다리던 가입 신청은 지워집니다.</p>
                )}
            </FormSectionCard>

            <FormError>{error}</FormError>
            <FormActions
                submitLabel={clubId ? '저장' : '클럽 만들기'} isPending={isPending}
                onCancel={() => navigate(clubId ? clubHref(clubId) : CLUBS_PATH)}
            />
        </form>
    )
}
