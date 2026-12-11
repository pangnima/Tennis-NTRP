/**
 * 이름 가리기 — 참가하기 전의 사람에게 보이는 자리(매칭 리스트의 호스트)에서 실명을 다 보이지 않는다(12-11 오너 결정).
 * 첫 글자와 끝 글자만 남기고 가운데를 `*`로 바꾼다: 「김철수」 → 「김*수」, 「김수」 → 「김*」, 「남궁민수」 → 「남**수」.
 * 긴 이름(영문 등)은 별을 셋까지만 찍는다 — 글자 수까지 알려 줄 일이 없고 칸이 좁다.
 */
const MAX_STARS = 3

export function maskName(name: string): string {
    const chars = [...name.trim()]
    if (chars.length <= 1) return chars.join('')
    if (chars.length === 2) return `${chars[0]}*`
    return `${chars[0]}${'*'.repeat(Math.min(chars.length - 2, MAX_STARS))}${chars[chars.length - 1]}`
}

/**
 * 매칭 리스트의 호스트 표기 — 「닉네임(김*수)」. 닉네임이 부르는 이름이고 가린 실명은 알아볼 단서다.
 * `maskedName`은 **이미 가린 이름**이다(서버가 가려서 넘긴다). 닉네임이 없으면(옛 행) 가린 이름만.
 */
export function hostLabel(nickname: string | null | undefined, maskedName: string): string {
    const nick = nickname?.trim()
    if (!nick) return maskedName
    return maskedName ? `${nick}(${maskedName})` : nick
}
