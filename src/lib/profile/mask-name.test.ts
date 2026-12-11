import { describe, expect, it } from 'vitest'

import { hostLabel, maskName } from './mask-name'

describe('maskName — 첫 글자와 끝 글자만 남긴다', () => {
    it.each([
        ['김철수', '김*수'],
        ['김수', '김*'],
        ['남궁민수', '남**수'],
        ['남자19', '남**9'],
        ['Pyeongwoo Jang', 'P***g'],
        ['김', '김'],
        ['  김철수  ', '김*수'],
        ['', ''],
    ])('%s → %s', (name, masked) => {
        expect(maskName(name)).toBe(masked)
    })

    it('가린 이름에서 가운데 글자는 읽히지 않는다', () => {
        expect(maskName('김철수')).not.toContain('철')
    })
})

describe('hostLabel — 「닉네임(김*수)」', () => {
    it('닉네임 + 가린 실명', () => {
        expect(hostLabel('백핸드장인', maskName('김철수'))).toBe('백핸드장인(김*수)')
    })

    it('닉네임이 없으면 가린 이름만', () => {
        expect(hostLabel(null, maskName('김철수'))).toBe('김*수')
        expect(hostLabel('  ', maskName('김철수'))).toBe('김*수')
    })

    it('실명을 그대로 싣지 않는다', () => {
        expect(hostLabel('철수짱', maskName('김철수'))).not.toContain('김철수')
    })
})
