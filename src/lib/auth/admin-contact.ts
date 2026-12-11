/**
 * 운영자 문의 이메일(Week 61 결정 — 이메일 주소 표시). 로그인 전 화면에 그대로 노출되므로 전용 주소로
 * 바꾸고 싶으면 여기만 고친다. null이면 안내가 채널 없이 일반 문구만 보인다.
 *
 * 계정 메일(비밀번호 찾기 · 아이디 찾기의 [메일로 전체 아이디 받기] · 내 정보의 [이메일 변경])은 12-11부터 늘 나간다 —
 * Resend(`noreply@ntrp.me`) + Supabase dev·prod 커스텀 SMTP, 절차는 `docs/setup-and-release.md` §7.6.
 * 꺼 두던 스위치(`AUTH_MAIL_ENABLED`)와 그동안의 운영자 문의 화면은 운영 수신을 확인한 12-11에 걷었다.
 */
export const ADMIN_CONTACT_EMAIL: string | null = 'pangnima@gmail.com'
