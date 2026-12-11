/**
 * 계정 메일 스위치 — **아이디·비밀번호 찾기 메일을 보낼지**를 한 곳에서 정한다(Week 61 → 11-30).
 *
 * 이 값 하나가 켜는 것 셋:
 *   · 비밀번호 찾기 폼(`requestPasswordResetAction`) · 아이디 찾기의 [메일로 받기](`sendLoginIdMailAction`) —
 *     메일 한 통은 재설정 링크 하나다. 링크를 열면 `/reset-password`가 전체 아이디와 새 비밀번호 칸을 함께 보인다.
 *   · 내 정보의 [이메일 변경](`changeEmailAction`) — Supabase가 새 주소로 확인 메일을 보내고 링크를 눌러야 바뀐다
 *     (11-30 dev에서 확인: Confirm email이 꺼져 있어도 변경은 확인 메일을 거친다).
 *
 * **12-11에 켰다** — Resend(`noreply@ntrp.me`) + Supabase dev·prod 커스텀 SMTP, 절차는 `docs/setup-and-release.md` §7.6.
 * dev에서 세 메일 모두 실제 수신 확인. 아래는 꺼 두었던 동안의 사정(다시 꺼야 할 때 읽는다).
 *
 * 꺼 둔 이유: 메일이 나가려면 커스텀 SMTP가 있어야 하고, 그러려면 발신 도메인이 필요하다. 도메인 구매 전까지
 * Supabase 기본 SMTP는 조직 팀원 주소에만 배달하므로, 그 상태에서 폼을 보이면 화면은 "보냈습니다"라
 * 말하고 메일은 오지 않는 조용한 고장이 된다. 그래서 그동안은 **운영자 문의 안내**로 대신한다.
 *
 * 켜는 순서는 ROADMAP 「도메인 산 날」: 도메인 구매 → Resend 도메인 인증(SPF·DKIM·DMARC) → Supabase dev·prod
 * Authentication › SMTP Settings(host smtp.resend.com · port 465 · user resend · password = API key ·
 * sender noreply@도메인) → 템플릿 둘: Reset Password(링크 `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`) ·
 * Change Email Address(`…&type=email_change`) → **Secure email change 끄기**(켜 두면 옛 주소도 확인해야 해서, 오타 난
 * 주소를 고치려는 사람이 영영 못 바꾼다) → auth_logs `mail.send`의 `mail_from`이 우리 도메인인지 확인 → `true`.
 */
export const AUTH_MAIL_ENABLED = true

/**
 * 운영자 문의 이메일(Week 61 결정 — 이메일 주소 표시). 로그인 전 화면에 그대로 노출되므로 전용 주소로
 * 바꾸고 싶으면 여기만 고친다. null이면 안내 카드가 채널 없이 일반 문구만 보인다.
 */
export const ADMIN_CONTACT_EMAIL: string | null = 'pangnima@gmail.com'
