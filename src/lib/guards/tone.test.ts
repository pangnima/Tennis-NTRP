import { describe, expect, it } from 'vitest'
import { SOURCE_FILES } from '@/lib/design/testing/source-files'

/**
 * 문체 지킴이 — **화면의 문장은 해요체**(오너 결정 12-27 · `docs/design-system.md` 8.1).
 * 「~습니다 · ~ㅂ니다 · ~십시오」로 끝나는 문장을 화면 문구에 적지 않는다(「~어요 · ~해요 · ~이에요 · ~해 주세요」).
 * 버튼 · 탭 · 상태 배지는 명사형이라 이 검사와 무관하다.
 */

/** 문체가 다른 곳 — 이유와 함께 둔다 */
const EXEMPT_PREFIXES: readonly string[] = [
    'lib/legal/', // 이용약관 · 개인정보처리방침 — 법적 문서는 합쇼체를 지킨다
]

/** 합쇼체로 남기는 문장 — 글자 그대로 적고 이유를 단다 */
const EXEMPT_PHRASES: readonly string[] = [
    '그동안 이용해 주셔서 감사합니다.', // 탈퇴 인사 — 오너 결정 12-27(마지막 인사는 격식을 지킨다)
]

/** 받침 ㅂ으로 끝나는 음절 + 「니다 · 니까」, 또는 「십시오」 */
const FORMAL = /[가-힣](니다|니까)|십시오/g
const endsWithBieup = (ch: string) => (ch.charCodeAt(0) - 0xac00) % 28 === 17

/** 주석은 화면 문구가 아니다 */
const stripComments = (text: string) =>
    text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/(?<![:'"`\w])\/\/[^\n]*/g, '')

function formalLines(text: string): string[] {
    const hits: string[] = []
    for (const raw of stripComments(text).split('\n')) {
        const line = EXEMPT_PHRASES.reduce((acc, phrase) => acc.replaceAll(phrase, ''), raw)
        // 서버 로그 · 개발자용 예외는 회원이 읽는 글이 아니다
        if (line.includes('console.') || line.includes('throw new Error')) continue
        for (const m of line.matchAll(FORMAL)) {
            if (m[0] === '십시오' || endsWithBieup(m[0][0])) hits.push(line.trim().slice(0, 80))
        }
    }
    return hits
}

describe('화면의 문장은 해요체다', () => {
    it('「~습니다 · ~ㅂ니다 · ~십시오」를 화면 문구에 적지 않는다(약관 · 방침 제외)', () => {
        const found = SOURCE_FILES.filter((f) => !EXEMPT_PREFIXES.some((p) => f.rel.startsWith(p)))
            .flatMap((f) => formalLines(f.text).map((line) => `${f.rel}: ${line}`))
        expect(found, '해요체로 적어 주세요 — docs/design-system.md 8.1').toEqual([])
    })

    it('약관 · 방침은 합쇼체를 지킨다', () => {
        const legal = SOURCE_FILES.filter((f) => f.rel === 'lib/legal/terms.ts' || f.rel === 'lib/legal/privacy.ts')
        expect(legal).toHaveLength(2)
        for (const f of legal) expect(formalLines(f.text).length, f.rel).toBeGreaterThan(50)
    })
})
