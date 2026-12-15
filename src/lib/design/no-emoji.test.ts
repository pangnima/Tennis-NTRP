import { describe, expect, it } from 'vitest'

import { lineHits } from './testing/source-files'

/**
 * 이모지 금지 지킴이(docs/design-system.md §6.4) — 사건·상태의 그림은 아이콘(`EventIcon`)과 색 토큰이 맡는다.
 * 이모지는 기기·글꼴마다 모양이 다르고 색이 토큰 밖에서 온다(통계의 연승 🔥·연패 🧊가 남아 있었다, 12-15).
 *
 * 찾는 것 = **이모지로 그려지는 문자**: 기본 표현이 이모지인 문자(`Emoji_Presentation` — 🔥·✅·국기 글자 등)와
 * 앞 글자를 이모지로 바꾸는 변형 선택자 U+FE0F. 글자로 그려지는 기호(© ® ™ ⚠ ↔ ⇄ ★)는 걸지 않는다 — 주석의 ⚠·↔와
 * 화면의 [⇄]·별(★)은 글자다. 대상은 앱 소스 전부(테스트 파일·`components/ui` 제외 — `SOURCE_FILES`).
 */
const EMOJI = /[\p{Emoji_Presentation}️]/u

describe('이모지를 쓰지 않는다', () => {
    it('검사식이 이모지만 걸고 글자 기호는 지나간다', () => {
        for (const ch of ['🔥', '🧊', '✅', '🎾', '⚠️']) expect(EMOJI.test(ch), ch).toBe(true)
        for (const ch of ['©', '®', '™', '⚠', '↔', '⇄', '★', '·', '「']) expect(EMOJI.test(ch), ch).toBe(false)
    })

    it('앱 소스에 이모지가 없다', () => {
        expect(lineHits(EMOJI)).toEqual([])
    })
})
