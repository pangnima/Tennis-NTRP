import { describe, it, expect } from 'vitest'
import { normalizeNickname, validateNickname, withHonorific, NICKNAME_MAX_LEN } from './nickname'

describe('normalizeNickname', () => {
    it.each([
        ['  백핸드장인  ', '백핸드장인'],
        ['홍  길동', '홍 길동'],
        ['홍\t길동', '홍 길동'],
        ['', ''],
    ])('%s → %s', (input, expected) => {
        expect(normalizeNickname(input)).toBe(expected)
    })

    it.each([[null], [undefined]])('빈 값은 빈 문자열 (%s)', (input) => {
        expect(normalizeNickname(input)).toBe('')
    })
})

describe('validateNickname', () => {
    it.each([['백핸드장인'], ['ab'], ['홍 길동'], ['가'.repeat(NICKNAME_MAX_LEN)]])(
        '%s 허용',
        (input) => {
            expect(validateNickname(input)).toBeNull()
        }
    )

    it.each([
        ['', '빈 값'],
        ['   ', '공백만'],
        ['가', '1자'],
        ['가'.repeat(NICKNAME_MAX_LEN + 1), '상한 초과'],
        ['백핸드\u0007장인', '제어문자'],
    ])('%s 거부 (%s)', (input) => {
        expect(validateNickname(input)).not.toBeNull()
    })

    it('앞뒤 공백을 뺀 길이로 판정한다', () => {
        expect(validateNickname(`  ${'가'.repeat(NICKNAME_MAX_LEN)}  `)).toBeNull()
    })
    it('제어 문자는 막고 이모지·영문은 둔다(정규식 → 코드포인트 검사, 12-16)', () => {
        expect(validateNickname('홍길\u0000동')).toBe('닉네임에 사용할 수 없는 문자가 있습니다.')
        expect(validateNickname('홍길\u007f동')).toBe('닉네임에 사용할 수 없는 문자가 있습니다.')
        expect(validateNickname('Ace🎾')).toBeNull()
    })
})

describe('withHonorific — 「님」은 한 번만', () => {
    it('보통 이름에는 붙인다', () => {
        expect(withHonorific('홍길동')).toBe('홍길동님')
        expect(withHonorific('게스트A')).toBe('게스트A님')
    })
    it('이미 「님」으로 끝나면 붙이지 않는다(비회원 이름은 자유 글자)', () => {
        expect(withHonorific('김코치님')).toBe('김코치님')
        expect(withHonorific('  코치님  ')).toBe('코치님')
    })
    it('빈 이름은 빈 글자', () => {
        expect(withHonorific('')).toBe('')
        expect(withHonorific('   ')).toBe('')
    })
})
