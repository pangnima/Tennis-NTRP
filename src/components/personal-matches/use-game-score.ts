'use client'

import { useState } from 'react'
import type { PersonalMatchSetScore } from '@/types'

// 빈 스코어 — NaN은 입력란을 비워 두기 위한 표시값(SetScoreRow가 ''로 렌더)
const EMPTY_SCORE: PersonalMatchSetScore = { me: NaN, opp: NaN }

/**
 * 스코어 수정 폼의 스코어 state + 핸들러 — 한 게임 = 스코어 하나(0105).
 * 빈 값은 NaN으로 보관해 한 자리 숫자를 지울 수 있게 한다.
 */
export function useGameScore(initial?: PersonalMatchSetScore) {
    const [score, setScore] = useState<PersonalMatchSetScore>(initial ?? EMPTY_SCORE)

    function update(field: 'me' | 'opp', val: string) {
        if (val === '') return setScore((prev) => ({ ...prev, [field]: NaN }))
        const num = parseInt(val, 10)
        if (isNaN(num) || num < 0 || num > 99) return
        setScore((prev) => ({ ...prev, [field]: num }))
    }
    // 복식 애드/듀스. undefined = 미지정(둘 다 듀스).
    const setMyAd = (v: 'me' | 'partner' | undefined) => setScore((prev) => ({ ...prev, myAd: v }))
    const setOppAd = (v: 'opponent' | 'opponent2' | undefined) => setScore((prev) => ({ ...prev, oppAd: v }))

    return { score, update, setMyAd, setOppAd }
}
