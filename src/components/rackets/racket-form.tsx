'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { FormSectionCard } from '@/components/common/form-section-card'
import { useNavigate } from '@/components/common/navigation-feedback'
import { TextField } from '@/components/common/text-field'
import { RacketStringFields } from '@/components/rackets/racket-string-fields'
import { StringTypeHelp } from '@/components/rackets/string-type-help'
import { saveRacketAction } from '@/lib/actions/rackets'
import { RACKET_NAME_MAX, retargetForType, validateRacket, type RacketForm as RacketFormValues } from '@/lib/rackets/racket'
import { STRING_TYPE_LABEL, STRING_TYPES, TARGET_DAYS_RANGE, TARGET_GAMES_RANGE } from '@/lib/rackets/string-health'

const TYPE_OPTIONS = STRING_TYPES.map((value) => ({ value, label: STRING_TYPE_LABEL[value] }))
const TWO_COL = 'grid gap-x-3 gap-y-5 sm:grid-cols-2'
const LIST_PATH = '/profile/rackets'

type Props = {
    initial: RacketFormValues
    today: string
    /** 있으면 수정 */
    racketId?: string
}

/**
 * 라켓 추가 · 수정 — 전체 화면 한 장. 줄 이름 · 텐션은 한 줄에 나란히, 하이브리드일 때만 메인 · 크로스 두 줄(`RacketStringFields`). 줄 종류를 고르면 교체 기준이 그 종류의 권장값으로 채워지되,
 * **본인이 고친 값은 덮어쓰지 않는다**(`retargetForType`). 칸은 전부 controlled라 서버 오류 뒤에도 남는다.
 */
export function RacketForm({ initial, today, racketId }: Props) {
    const router = useRouter()
    const navigate = useNavigate()
    const [values, setValues] = useState<RacketFormValues>(initial)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const set = (patch: Partial<RacketFormValues>) => { setValues((prev) => ({ ...prev, ...patch })); setError(null) }

    function submit() {
        const invalid = validateRacket(values, today)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            const result = await reachable(() => saveRacketAction(racketId ?? null, values))
            if (result.error) return setError(result.error)
            router.push(LIST_PATH)
        })
    }

    return (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <FormSectionCard title="라켓" contentClassName="space-y-5">
                <TextField
                    id="racket-name" label="라켓 이름 *" value={values.name} maxLength={RACKET_NAME_MAX}
                    onChange={(e) => set({ name: e.target.value })} placeholder="예: 퓨어 에어로 98"
                />
            </FormSectionCard>
            <FormSectionCard title="스트링" contentClassName="space-y-5">
                {/* 종류는 셀렉트(12-24 오너 — 네 칸 토글로 바꿨다가 되돌렸다) */}
                <Field label="종류" required>
                    <EnumSelect
                        value={values.stringType} options={TYPE_OPTIONS} ariaLabel="스트링 종류"
                        onValueChange={(next) => { setValues((prev) => retargetForType(prev, next)); setError(null) }}
                    />
                </Field>
                <StringTypeHelp />
                <RacketStringFields values={values} onChange={set} />
                <TextField
                    id="racket-strung" label="줄을 간 날 *" type="date" value={values.lastStrungAt} max={today}
                    onChange={(e) => set({ lastStrungAt: e.target.value })} message="다음 날부터 친 게임을 셉니다. 지난 날은 이날부터 셉니다."
                />
            </FormSectionCard>
            <FormSectionCard title="교체 기준" contentClassName="space-y-3">
                <div className={TWO_COL}>
                    <TextField
                        id="racket-target-games" label="게임 수 *" inputMode="numeric" value={values.targetGames} maxLength={3}
                        onChange={(e) => set({ targetGames: e.target.value.replace(/\D/g, '') })}
                        message={`${TARGET_GAMES_RANGE.min}~${TARGET_GAMES_RANGE.max}게임 · 단식은 2게임으로 셉니다`}
                    />
                    <TextField
                        id="racket-target-days" label="날 수 *" inputMode="numeric" value={values.targetDays} maxLength={3}
                        onChange={(e) => set({ targetDays: e.target.value.replace(/\D/g, '') })}
                        message={`${TARGET_DAYS_RANGE.min}~${TARGET_DAYS_RANGE.max}일`}
                    />
                </div>
            </FormSectionCard>

            <FormError>{error}</FormError>
            <FormActions submitLabel={racketId ? '저장' : '라켓 추가'} onCancel={() => navigate(LIST_PATH)} isPending={isPending} />
        </form>
    )
}
