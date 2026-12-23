/**
 * 서버 액션이 **닿지 못했을 때**(연결 끊김 · 배포 중 · 서버 오류) — 호출은 결과를 돌려주지 않고 예외를 던진다.
 *
 * 그 예외를 그대로 두면 `(main)/error.tsx`까지 올라가 화면이 통째로 오류 화면으로 바뀌고, **적던 것이 사라진다**
 * (코트에서 신호가 약할 때 스코어 여러 줄을 적고 [저장] — 12-24 점검). 그래서 액션을 부르는 손은 이 함수로 감싸
 * 예외를 「거절」과 같은 모양(`{ error }`)으로 바꾸고, 그 자리의 한 줄로 말한다. 입력은 그대로 남아 다시 누르면 된다.
 *
 * `redirect()` · `notFound()`는 Next가 예외로 실어 나른다(`digest`가 `NEXT_`로 시작) — 삼키면 이동이 사라지므로 **다시 던진다**.
 */
export const UNREACHABLE_MESSAGE = '연결이 끊겨 처리하지 못했습니다. 연결을 확인하고 다시 눌러 주세요.'

/** Next가 흐름 제어에 쓰는 예외인가 — 화면 이동 · 404 */
export function isNextControlError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null || !('digest' in error)) return false
    const digest = (error as { digest?: unknown }).digest
    return typeof digest === 'string' && digest.startsWith('NEXT_')
}

/** 액션을 부른다 — 닿지 못하면 `{ error: UNREACHABLE_MESSAGE }`. 액션의 결과 모양(`ActionResult` — `error: string | null`)을 그대로 지킨다 */
export async function reachable<T extends { error: string | null }>(call: () => Promise<T>): Promise<T> {
    try {
        return await call()
    } catch (error) {
        if (isNextControlError(error)) throw error
        return { error: UNREACHABLE_MESSAGE } as T
    }
}

/**
 * `useActionState`의 액션용 — 결과 모양이 `{ error?: string }`인 폼 상태. 닿지 못하면 `{ error: UNREACHABLE_MESSAGE }`를 상태로 돌려준다
 * (form action의 예외도 오류 경계로 올라가 적던 칸이 화면째 사라진다)
 */
export async function reachableState<S extends { error?: string } | null>(call: () => Promise<S>): Promise<S> {
    try {
        return await call()
    } catch (error) {
        if (isNextControlError(error)) throw error
        return { error: UNREACHABLE_MESSAGE } as S
    }
}

/** 문구(또는 null)를 돌려주는 실행기용 — `ConfirmDialog`의 `onConfirm` */
export async function reachableMessage(call: () => Promise<string | null>): Promise<string | null> {
    try {
        return await call()
    } catch (error) {
        if (isNextControlError(error)) throw error
        return UNREACHABLE_MESSAGE
    }
}
