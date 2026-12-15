import { describe, expect, it } from 'vitest'

import { hostLabel, maskName, memberLabel, splitMemberLabel } from './mask-name'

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

describe('memberLabel — 남은 「닉네임(김*수)」, 나는 「닉네임(홍길동)」', () => {
    it('남', () => {
        expect(memberLabel({ name: '김철수', nickname: '백핸드장인' })).toBe('백핸드장인(김*수)')
    })
    it('나에게는 전체 이름', () => {
        expect(memberLabel({ name: '김철수', nickname: '백핸드장인' }, { self: true })).toBe('백핸드장인(김철수)')
    })
    it('닉네임이 없으면 가린 이름만', () => {
        expect(memberLabel({ name: '김철수', nickname: null })).toBe('김*수')
        expect(memberLabel({ name: '김수', nickname: '' })).toBe('김*')
    })
    it('탈퇴는 문자열을 가리지 않는다', () => {
        expect(memberLabel({ name: '탈퇴한 회원', nickname: '탈퇴한 회원', deleted: true })).toBe('탈퇴한 회원')
    })
    it('영문 이름', () => {
        expect(memberLabel({ name: 'Pyeongwoo Jang', nickname: 'PJ' })).toBe('PJ(P***g)')
    })
})

describe('splitMemberLabel — 닉네임 │ (가린 이름)', () => {
    it.each([
        ['백핸드장인(김*수)', '백핸드장인', '(김*수)'],
        ['a(b)(김*수)', 'a(b)', '(김*수)'],
        ['김*수', '김*수', ''],
        ['탈퇴한 회원', '탈퇴한 회원', ''],
    ])('%s', (label, head, tail) => {
        expect(splitMemberLabel(label)).toEqual({ head, tail })
    })
})
