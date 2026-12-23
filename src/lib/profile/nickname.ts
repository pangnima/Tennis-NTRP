/**
 * 닉네임 규칙 (순수 함수, DB 접근 없음).
 *
 * `signup-fields.ts`에 두지 않는 이유는 닉네임이 **프로필 설정에서도 수정 가능**하기 때문이다 —
 * 그 경로에서는 '가입 폼 상수'라는 모듈 이름이 거짓이 된다. 가입 폼과 프로필 설정이
 * 같은 규칙 한 벌을 보게 하려고 별도 파일로 뺐다.
 *
 * ⚠ 길이는 DB 제약 `users_nickname_check`(0079)의 거울이고, 유일성은 부분 유니크 인덱스
 *    `users_nickname_unique_idx`가 쥔다 — **여기서는 유일성을 판정하지 않는다**(순수 함수라 DB를 모른다).
 */

/** users_nickname_check(0079)와 동일 */
export const NICKNAME_MIN_LEN = 2
/** users_nickname_check(0079)와 동일 */
export const NICKNAME_MAX_LEN = 20

/**
 * 저장·비교용 정규형 — 앞뒤 공백을 버리고 가운데 연속 공백을 하나로 합친다.
 * 유니크 인덱스가 `lower(btrim(nickname))`을 보므로 **앞뒤 공백만 다른 닉네임은 이미 중복**이다.
 * 가운데 공백까지 합치는 것은 '홍 길동'과 '홍  길동'이 화면에서 같아 보이는 것을 막기 위해서다.
 */
export function normalizeNickname(value: string | null | undefined): string {
    return (value ?? '').trim().replace(/\s+/g, ' ')
}

/**
 * 저장해도 되는 닉네임인가. 문제가 있으면 화면에 그대로 쓸 한국어 문구를, 없으면 null을 돌려준다.
 * (서버 액션이 `{ error }`에 그대로 넣을 수 있는 형태 — `updatePasswordAction`의 조기 return과 같은 결.)
 */
export function validateNickname(value: string | null | undefined): string | null {
    const nickname = normalizeNickname(value)
    // 글자 수는 DB(`char_length`)처럼 코드 포인트로 센다 — `length`로 세면 그림 글자 하나가 두 자로 세어져 앱은 통과하고 DB가 막았다(12-24)
    const chars = [...nickname].length
    if (chars === 0) return '닉네임을 입력해 주세요.'
    if (chars < NICKNAME_MIN_LEN) return `닉네임은 ${NICKNAME_MIN_LEN}자 이상이어야 합니다.`
    if (chars > NICKNAME_MAX_LEN) return `닉네임은 ${NICKNAME_MAX_LEN}자 이하여야 합니다.`
    // 제어문자는 화면을 깨뜨리고 검색·비교를 어긋나게 한다. 그 밖의 문자는 막지 않는다 —
    // 실명·영문·이모지 중 무엇을 쓸지는 규칙이 정할 일이 아니다.
    if (hasControlChar(nickname)) return '닉네임에 사용할 수 없는 문자가 있습니다.'
    // 탈퇴한 사람의 자리 이름 — 활동 중인 회원이 쓰면 화면에서 구분되지 않는다(12-01)
    if (nickname === RESERVED_WITHDRAWN_NAME) return '사용할 수 없는 닉네임입니다.'
    return null
}

/**
 * 제어 문자(U+0000~U+001F · U+007F)가 섞였나 — 코드포인트로 센다. 정규식 문자 범위로 적으면 소스에 날것의 제어 문자가
 * 들어가 git이 이 파일을 바이너리로 보고 diff를 숨겼고(12-16), 이스케이프로 적으면 lint(no-control-regex)가 막는다.
 */
function hasControlChar(text: string): boolean {
    for (const ch of text) {
        const code = ch.codePointAt(0) ?? 0
        if (code < 0x20 || code === 0x7f) return true
    }
    return false
}

export const NICKNAME_TAKEN_MESSAGE = '이미 사용 중인 닉네임입니다.'

/** 탈퇴한 회원의 자리 이름(DB `delete_my_account`가 넣는 값) — 닉네임·이름으로 쓸 수 없다 */
export const RESERVED_WITHDRAWN_NAME = '탈퇴한 회원'

/**
 * 이름 뒤에 붙는 「님」 — **이미 「님」으로 끝나는 이름**이면 붙이지 않는다(「게스트님님으로」 방지, 12-16).
 * 비회원 이름은 손으로 적는 자유 글자라(`게스트A`·`김코치님`) 끝이 「님」일 수 있다. 붙여 쓰는 자리마다 이 함수를 거친다.
 */
export function withHonorific(name: string): string {
    const trimmed = name.trim()
    if (!trimmed) return ''
    return trimmed.endsWith('님') ? trimmed : `${trimmed}님`
}
