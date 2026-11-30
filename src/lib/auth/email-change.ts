/**
 * 내 정보의 이메일 변경 검증(11-30) — 이메일은 아이디·비밀번호 찾기 메일을 받는 주소다.
 *
 * 가입 때 이메일을 확인하지 않으므로, 오타를 낸 사람이 스스로 바로잡는 문이 여기다. 바꾸면 Supabase가 **새 주소로
 * 확인 메일**을 보내고(11-30 dev에서 확인 — Confirm email이 꺼져 있어도 변경은 확인을 거친다), 그 링크를 눌러야 바뀐다.
 * 그래서 메일을 보낼 수 있을 때만 연다(`AUTH_MAIL_ENABLED`). 액션은 현재 비밀번호도 다시 확인한다.
 * 중복은 Supabase가 판정한다(`already been registered` → `mapAuthError`).
 */
import { looksLikeEmail, normalizeEmail } from '@/lib/auth/email'

export type EmailChangeCheck = { ok: true; email: string } | { ok: false; error: string }

export function validateEmailChange(current: string | null | undefined, raw: string | null | undefined): EmailChangeCheck {
    const email = normalizeEmail(raw)
    if (!email) return { ok: false, error: '새 이메일을 입력해 주세요.' }
    if (!looksLikeEmail(email)) return { ok: false, error: '이메일 형식이 올바르지 않습니다.' }
    if (email === normalizeEmail(current)) return { ok: false, error: '지금 쓰는 이메일과 같습니다.' }
    return { ok: true, email }
}
