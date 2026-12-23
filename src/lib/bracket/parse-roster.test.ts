import { describe, expect, it } from 'vitest'

import { parseRoster } from './parse-roster'

const names = (text: string) => parseRoster(text).map((row) => row.name)

describe('parseRoster — 카톡 명단을 너그럽게 읽는다', () => {
    it('한 줄에 한 사람 — 이름 · 성별 · NTRP', () => {
        expect(parseRoster('홍길동 남 3.0\n김영희 여 2.5')).toEqual([
            { name: '홍길동', gender: 'male', ntrp: 3 },
            { name: '김영희', gender: 'female', ntrp: 2.5 },
        ])
    })

    it('쉼표로 여러 사람, 빈 줄은 건너뛴다', () => {
        expect(names('박철수, 이민수, 최지훈, 정수진\n\n   \n강민호')).toEqual(['박철수', '이민수', '최지훈', '정수진', '강민호'])
    })

    it('빈칸으로 이어 쓴 한글 이름은 사람마다 따로 — 성별 · NTRP는 앞사람에게 붙는다', () => {
        expect(parseRoster('홍길동 김영희 박철수')).toHaveLength(3)
        expect(parseRoster('홍길동 남 3.0 김영희 여 2.5')).toEqual([
            { name: '홍길동', gender: 'male', ntrp: 3 },
            { name: '김영희', gender: 'female', ntrp: 2.5 },
        ])
    })

    it('줄 머리의 번호 · 글머리표 · 이름표를 걷는다 — 「1.」이 NTRP 1.0이 되지 않는다', () => {
        expect(parseRoster('1. 홍길동\n2) 김영희 여\n- 박철수\n• 이민수 4.0\n3 최지훈')).toEqual([
            { name: '홍길동' }, { name: '김영희', gender: 'female' }, { name: '박철수' }, { name: '이민수', ntrp: 4 }, { name: '최지훈' },
        ])
        expect(names('참석: 홍길동, 김영희')).toEqual(['홍길동', '김영희'])
    })

    it('괄호 · 빗금 · 영문 성별 · 붙여 쓴 소수', () => {
        expect(parseRoster('홍길동(여/2.5)')).toEqual([{ name: '홍길동', gender: 'female', ntrp: 2.5 }])
        expect(parseRoster('홍길동,남,3.0\n3.5 김영희')).toEqual([{ name: '홍길동', gender: 'male', ntrp: 3 }, { name: '김영희', ntrp: 3.5 }]) // 표에서 긁은 줄 · 값이 먼저
        expect(names('홍길동/김영희/박철수')).toEqual(['홍길동', '김영희', '박철수'])
        expect(names('Tom, Lee')).toEqual(['Tom', 'Lee'])
        expect(parseRoster('김영희 F 3.5, 박철수 m')).toEqual([{ name: '김영희', gender: 'female', ntrp: 3.5 }, { name: '박철수', gender: 'male' }])
        expect(parseRoster('이민수3.0')).toEqual([{ name: '이민수', ntrp: 3 }])
        expect(names('홍길동2')).toEqual(['홍길동2']) // 동명이인 표시는 이름이다
    })

    it('영문 이름은 빈칸으로 이어진다', () => {
        expect(parseRoster('Tom Lee 남 3.5\nJohn Smith')).toEqual([{ name: 'Tom Lee', gender: 'male', ntrp: 3.5 }, { name: 'John Smith' }])
    })

    it('범위 밖 숫자는 NTRP로 쓰지 않고 표시만 남긴다, 전화번호는 버린다', () => {
        expect(parseRoster('홍길동 남 9.0')).toEqual([{ name: '홍길동', gender: 'male', ntrpIgnored: true }])
        expect(parseRoster('김영희 0.5')).toEqual([{ name: '김영희', ntrpIgnored: true }])
        expect(parseRoster('박철수 010-1234-5678 3.0')).toEqual([{ name: '박철수', ntrp: 3 }])
        expect(parseRoster('이민수 7')).toEqual([{ name: '이민수', ntrp: 7 }])
    })

    it('같은 이름은 넣지 않는다 — 앞줄과도, 이미 있는 명단과도', () => {
        expect(parseRoster('홍길동\n김영희\n홍길동 남').map((row) => row.skip)).toEqual([undefined, undefined, 'duplicate'])
        expect(parseRoster('홍길동, 박철수', { taken: ['홍길동'] }).map((row) => row.skip)).toEqual(['duplicate', undefined])
    })

    it('자리가 없으면 넘치는 사람을 표시한다 — 중복은 자리를 쓰지 않는다', () => {
        const rows = parseRoster('가, 나, 가, 다, 라', { room: 3 })
        expect(rows.map((row) => row.skip)).toEqual([undefined, undefined, 'duplicate', undefined, 'over'])
    })

    it('이름은 20자로 묶고 구분자를 걷는다, 빈 글자는 아무도 없다', () => {
        expect(names('가나다라마바사아자차카타파하가나다라마바사아자차')[0]).toHaveLength(20)
        expect(names('홍~길동')).toEqual(['홍 길동'])
        expect(parseRoster('')).toEqual([])
        expect(parseRoster(' , ,\n - ')).toEqual([])
    })
})

describe('카톡에서 긁은 글 — 사람이 아닌 것은 넣지 않는다(12-24)', () => {
    const names = (text: string) => parseRoster(text).map((row) => row.name)

    it('그림 글자 · 원문자 번호는 걷는다', () => {
        expect(names('\u2705 홍길동\n\u2460박철수\u2B50\uFE0F 김영희 여 3.0'.replace('박철수', '박철수\n'))).toEqual(['홍길동', '박철수', '김영희'])
    })

    it('날짜 · 시각 · 요일이 든 줄은 제목이다', () => {
        expect(names('12월 20일 참석명단\n토요일 19시 올림픽공원\n12/20 정모\n홍길동\n김영희')).toEqual(['홍길동', '김영희'])
    })

    it('제목에만 쓰는 말 · 기호뿐인 토큰은 이름이 아니다', () => {
        expect(names('참석자\n홍길동 ~ 김영희\n명단 박철수')).toEqual(['홍길동', '김영희', '박철수'])
    })

    it('NTRP가 붙은 줄은 날짜로 보지 않는다', () => {
        const rows = parseRoster('홍길동 3.5\n김영희 여/2.5')
        expect(rows.map((row) => [row.name, row.ntrp])).toEqual([['홍길동', 3.5], ['김영희', 2.5]])
    })
})
