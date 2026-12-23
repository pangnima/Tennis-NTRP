import { TextField } from '@/components/common/text-field'
import { STRING_NAME_MAX, TENSION_PART_MAX, type RacketForm } from '@/lib/rackets/racket'

type Values = Pick<RacketForm, 'stringType' | 'stringMain' | 'stringCross' | 'tensionMain' | 'tensionCross'>

/** 텐션 칸은 숫자와 점만 — 「54」 · 「54.5」 */
const tensionOnly = (value: string) => value.replace(/[^\d.]/g, '').slice(0, TENSION_PART_MAX)

/**
 * 줄 이름 · 텐션 — **메인(세로) · 크로스(가로) 두 칸씩**(12-24 오너 요청 — 하이브리드가 아니어도 줄 · 게이지 · 텐션을 달리 매는 사람이 많다).
 * 칸은 종류와 상관없이 늘 넷이다(생겼다 사라지면 화면이 흔들린다). 크로스는 선택 — 비우면 풀잡(같은 줄 · 같은 텐션)이다.
 * 저장은 한 글자로 합친다(「메인 / 크로스」 · 「54/50」 — `joinPair`). 이름은 좁은 화면에서 한 줄씩, 텐션은 짧은 숫자라 언제나 나란히.
 */
export function RacketStringFields({ values, onChange }: { values: Values; onChange: (patch: Partial<Values>) => void }) {
    const hybrid = values.stringType === 'hybrid'
    return (
        <>
            <div className="grid gap-x-3 gap-y-5 sm:grid-cols-2">
                <TextField
                    id="racket-string-main" label="메인(세로) 스트링 (선택)" value={values.stringMain} maxLength={STRING_NAME_MAX}
                    onChange={(e) => onChange({ stringMain: e.target.value })} placeholder="예: 알루파워 125"
                />
                <TextField
                    id="racket-string-cross" label="크로스(가로) 스트링 (선택)" value={values.stringCross} maxLength={STRING_NAME_MAX}
                    onChange={(e) => onChange({ stringCross: e.target.value })} placeholder={hybrid ? '예: X-One 130' : '비워 두면 풀잡'}
                    message="비워 두면 메인과 같은 줄(풀잡)입니다."
                />
            </div>
            <div className="grid grid-cols-2 gap-x-3">
                <TextField
                    id="racket-tension-main" label="메인 텐션(lbs)" inputMode="decimal" value={values.tensionMain}
                    onChange={(e) => onChange({ tensionMain: tensionOnly(e.target.value) })} placeholder="예: 54"
                />
                <TextField
                    id="racket-tension-cross" label="크로스 텐션(lbs)" inputMode="decimal" value={values.tensionCross}
                    onChange={(e) => onChange({ tensionCross: tensionOnly(e.target.value) })} placeholder="비우면 같음"
                />
            </div>
        </>
    )
}
