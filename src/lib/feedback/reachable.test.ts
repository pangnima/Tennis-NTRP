import { describe, expect, it } from 'vitest'

import { isNextControlError, reachable, reachableMessage, UNREACHABLE_MESSAGE } from './reachable'

const redirectError = () => Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;push;/matches/1;307;' })

describe('reachable — 서버 액션이 닿지 못해도 화면이 내려가지 않는다', () => {
    it('결과는 그대로 돌려준다(성공 · 거절 모두)', async () => {
        expect(await reachable(async () => ({ error: null, rows: [1] }))).toEqual({ error: null, rows: [1] })
        expect(await reachable(async () => ({ error: '정원이 찼습니다' }))).toEqual({ error: '정원이 찼습니다' })
    })

    it('연결이 끊겨 던진 예외는 거절과 같은 모양이 된다 — 입력이 남는다', async () => {
        const result = await reachable<{ error: string | null }>(async () => { throw new TypeError('Failed to fetch') })
        expect(result).toEqual({ error: UNREACHABLE_MESSAGE })
        expect(await reachableMessage(async () => { throw new TypeError('Load failed') })).toBe(UNREACHABLE_MESSAGE)
    })

    it('서버가 던진 오류(digest가 해시)도 그 자리의 한 줄로 말한다', async () => {
        const failed = Object.assign(new Error('server'), { digest: '2749183' })
        expect(await reachable<{ error: string | null }>(async () => { throw failed })).toEqual({ error: UNREACHABLE_MESSAGE })
    })

    it('redirect · notFound의 예외는 삼키지 않는다 — 삼키면 이동이 사라진다', async () => {
        await expect(reachable<{ error: string | null }>(async () => { throw redirectError() })).rejects.toThrow('NEXT_REDIRECT')
        await expect(reachableMessage(async () => { throw redirectError() })).rejects.toThrow('NEXT_REDIRECT')
        expect(isNextControlError(Object.assign(new Error('x'), { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' }))).toBe(true)
        expect(isNextControlError(new TypeError('Failed to fetch'))).toBe(false)
        expect(isNextControlError(null)).toBe(false)
    })
})
