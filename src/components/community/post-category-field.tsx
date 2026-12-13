'use client'

import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { POST_CATEGORY_LABEL, POST_CATEGORY_TAB, type PostCategory } from '@/lib/community/categories'

type Props = {
    /** 고를 수 있는 말머리 — 공지는 관리자에게만 온다 */
    categories: PostCategory[]
    value: PostCategory
    onChange: (category: PostCategory) => void
}

/**
 * 말머리 칸 — 제목과 한 줄에 선다. 좁은 화면의 닫힌 칸은 두 글자(「대타」 — 목록 탭과 같은 이름)로 줄여
 * 제목 칸에 폭을 내주고, 펼친 목록과 넓은 화면은 전체 이름(「대타 구함」)을 적는다.
 */
export function PostCategoryField({ categories, value, onChange }: Props) {
    return (
        <Field label="말머리" required>
            <EnumSelect
                ariaLabel="말머리" value={value} onValueChange={onChange}
                options={categories.map((c) => ({ value: c, label: POST_CATEGORY_LABEL[c] }))}
                renderValue={(c) => (
                    <>
                        <span className="sm:hidden">{POST_CATEGORY_TAB[c]}</span>
                        <span className="hidden sm:inline">{POST_CATEGORY_LABEL[c]}</span>
                    </>
                )}
            />
        </Field>
    )
}
