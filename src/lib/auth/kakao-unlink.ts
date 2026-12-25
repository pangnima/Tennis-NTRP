import 'server-only'

/**
 * 탈퇴 때 카카오 「연결 해제」(12-25) — 카카오 문서: 「서비스는 반드시 탈퇴 과정에 연결 해제 요청을 포함해 앱과 사용자의
 * 연결을 끊어야 합니다」(developers.kakao.com/docs/ko/kakaologin/common). 끊지 않으면 카카오 쪽에는 우리 앱과의 연결이 남아
 * 다시 가입할 때 동의 화면이 생략된다.
 *
 * 우리는 카카오 토큰을 저장하지 않으므로 **어드민 키 방식**으로 부른다(서버 env `KAKAO_ADMIN_KEY` — `NEXT_PUBLIC_` 금지).
 * **탈퇴를 막지 않는다**: 키가 없거나(아직 넣지 않은 배포) 카카오가 답하지 않으면 조용히 건너뛴다. 3초 안에 끝낸다.
 */

const UNLINK_URL = 'https://kapi.kakao.com/v1/user/unlink'
const TIMEOUT_MS = 3000

/** 카카오 연결 해제 — 성공했는지만 돌려준다. 던지지 않는다 */
export async function unlinkKakaoUser(kakaoUserId: string): Promise<boolean> {
    const adminKey = process.env.KAKAO_ADMIN_KEY
    if (!adminKey) return false
    try {
        const response = await fetch(UNLINK_URL, {
            method: 'POST',
            headers: {
                Authorization: `KakaoAK ${adminKey}`,
                'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
            },
            body: new URLSearchParams({ target_id_type: 'user_id', target_id: kakaoUserId }),
            signal: AbortSignal.timeout(TIMEOUT_MS),
            cache: 'no-store',
        })
        return response.ok
    } catch {
        return false
    }
}
