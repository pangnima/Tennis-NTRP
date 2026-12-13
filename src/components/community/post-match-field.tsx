'use client'

import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'

export type PostMatchOption = { value: string; label: string }

const NONE = 'none'

type Props = {
    options: PostMatchOption[]
    value: string | null
    onChange: (matchId: string | null) => void
}

/**
 * 글에 붙일 매칭 — **내가 호스트인 확정 전 매칭만**(「대타 구함」·「인원 모집」 글에서만 보인다).
 * 붙이면 글 아래에 그 매칭이 한 줄로 서고, 읽는 회원이 거기서 바로 참가를 신청한다 — 이 설명은 말머리 안내 한 줄이 맡는다
 * (칸마다 설명을 달면 폼의 위쪽이 무거워진다). 붙일 매칭이 없을 때만 이유를 적는다.
 */
export function PostMatchField({ options, value, onChange }: Props) {
    if (options.length === 0) {
        return (
            <Field label="매칭 붙이기" optional message="붙일 수 있는 매칭이 없습니다. 내가 호스트인 확정 전 매칭만 붙일 수 있습니다.">
                {null}
            </Field>
        )
    }
    return (
        <Field label="매칭 붙이기" optional>
            <EnumSelect
                ariaLabel="붙일 매칭"
                value={value ?? NONE}
                onValueChange={(v) => onChange(v === NONE ? null : v)}
                options={[{ value: NONE, label: '붙이지 않음' }, ...options]}
            />
        </Field>
    )
}
