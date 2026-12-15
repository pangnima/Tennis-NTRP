/**
 * 이름 가리기 — 남에게 보이는 회원 이름은 **어디서나** 실명을 다 보이지 않는다(12-11 목록 호스트 → 12-15 밤 오너 결정으로 전부).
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
 * 회원 표기 — 「닉네임(김*수)」. 닉네임이 부르는 이름이고 가린 실명은 알아볼 단서다.
 * `maskedName`은 **이미 가린 이름**이다(서버가 가려서 넘긴다). 닉네임이 없으면(옛 행) 가린 이름만.
 */
export function hostLabel(nickname: string | null | undefined, maskedName: string): string {
    const nick = nickname?.trim()
    if (!nick) return maskedName
    return maskedName ? `${nick}(${maskedName})` : nick
}

/** 이름 표기의 재료 — `users`의 한 행. `deleted`면 이름은 이미 「탈퇴한 회원」(익명화)이다 */
export type LabelSource = { name: string; nickname?: string | null; deleted?: boolean }

/**
 * 화면에 서는 회원 이름 하나(12-15 밤 오너 결정) — **남이면 「닉네임(김*수)」, 나에게는 「닉네임(홍길동)」**.
 * 탈퇴한 회원은 행의 이름(「탈퇴한 회원」) 그대로 — 문자열을 가리면 「탈***원」이 된다. 그래서 문자열이 아니라 `deleted`로 가른다.
 * 비회원은 이 함수를 타지 않는다(적은 이름이 곧 키 `guest:<이름>`이고, 가릴 실명이 아니다).
 * **서버에서 부른다** — 가린 이름만 브라우저로 보낸다(HTML·RSC에 남의 실명이 남지 않게).
 */
export function memberLabel(u: LabelSource, { self = false }: { self?: boolean } = {}): string {
    if (u.deleted) return u.name
    return hostLabel(u.nickname, self ? u.name.trim() : maskName(u.name))
}

/**
 * 표시용으로 가른 라벨 — 좁은 칸은 **닉네임이 먼저 줄어들고** 「(김*수)」는 남는다(`MemberLabelText`).
 * 닉네임 안에 괄호가 있어도 맨 끝 괄호 한 쌍만 꼬리로 본다. 꼬리가 없으면(닉네임 없음 · 탈퇴 · 가린 이름만) 전부가 앞.
 */
export function splitMemberLabel(label: string): { head: string; tail: string } {
    const open = label.lastIndexOf('(')
    if (open <= 0 || !label.endsWith(')')) return { head: label, tail: '' }
    return { head: label.slice(0, open), tail: label.slice(open) }
}
