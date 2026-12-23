import { TextField } from '@/components/common/text-field'
import { STRING_NAME_MAX, TENSION_MAX, TENSION_PART_MAX, type RacketForm } from '@/lib/rackets/racket'

type Values = Pick<RacketForm, 'stringType' | 'stringMain' | 'stringCross' | 'tensionMain' | 'tensionCross'>

/** 이름 칸은 남는 폭, 텐션 칸은 짧은 숫자라 좁게 — 360px에서도 한 줄에 선다 */
const ROW = 'grid grid-cols-[minmax(0,1fr)_6.5rem] gap-x-3'
/** 하이브리드의 텐션 한 칸은 숫자와 점만(「54.5」), 한 칸짜리는 「50/48」도 받는다 */
const partOnly = (value: string) => value.replace(/[^\d.]/g, '').slice(0, TENSION_PART_MAX)
const singleOnly = (value: string) => value.replace(/[^\d./]/g, '').slice(0, TENSION_MAX)

/**
 * 줄 이름 · 텐션 — **한 줄에 나란히**(이름 │ 텐션). 하이브리드일 때만 메인(세로) · 크로스(가로) **두 줄**이 된다(12-24 오너 결정 —
 * 다른 종류는 줄이 하나다). 종류를 바꾸면 적어 둔 글자는 새 모양으로 옮겨진다(`retargetForType`). 저장은 한 글자로(`formStringName`).
 */
export function RacketStringFields({ values, onChange }: { values: Values; onChange: (patch: Partial<Values>) => void }) {
    if (values.stringType !== 'hybrid') {
        return (
            <div className={ROW}>
                <TextField
                    id="racket-string-main" label="스트링 이름 (선택)" value={values.stringMain} maxLength={STRING_NAME_MAX}
                    onChange={(e) => onChange({ stringMain: e.target.value })} placeholder="예: 알루파워 125"
                />
                <TextField
                    id="racket-tension-main" label="텐션(lbs)" inputMode="decimal" value={values.tensionMain}
                    onChange={(e) => onChange({ tensionMain: singleOnly(e.target.value) })} placeholder="예: 52"
                />
            </div>
        )
    }
    return (
        <>
            <div className={ROW}>
                <TextField
                    id="racket-string-main" label="메인(세로) 스트링" value={values.stringMain} maxLength={STRING_NAME_MAX}
                    onChange={(e) => onChange({ stringMain: e.target.value })} placeholder="예: 알루파워 125"
                />
                <TextField
                    id="racket-tension-main" label="메인 텐션" inputMode="decimal" value={values.tensionMain}
                    onChange={(e) => onChange({ tensionMain: partOnly(e.target.value) })} placeholder="예: 54"
                />
            </div>
            <div className={ROW}>
                <TextField
                    id="racket-string-cross" label="크로스(가로) 스트링" value={values.stringCross} maxLength={STRING_NAME_MAX}
                    onChange={(e) => onChange({ stringCross: e.target.value })} placeholder="예: X-One 130"
                />
                <TextField
                    id="racket-tension-cross" label="크로스 텐션" inputMode="decimal" value={values.tensionCross}
                    onChange={(e) => onChange({ tensionCross: partOnly(e.target.value) })} placeholder="예: 50"
                />
            </div>
        </>
    )
}
