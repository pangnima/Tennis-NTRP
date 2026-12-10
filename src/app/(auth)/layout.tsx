/**
 * 인증 화면(로그인·가입·아이디/비밀번호 찾기·재설정)의 틀.
 * 높이는 `h-dvh` — `h-screen`(100vh)은 모바일 브라우저의 주소창만큼 화면 밖으로 나가 맨 아래 버튼이 가려졌다(12-01).
 * 본문은 `<main>` 하나(F-72-4 — 인증 화면에 랜드마크가 없었다).
 * **언제나 다크**(12-10 오너 결정) — 랜딩 → 로그인 → 가입이 같은 톤이고, 사진 위 글자의 대비를 한 번만 잰다. 로그인 뒤 앱은 설정을 따른다.
 */
export default function AuthLayout({
    children,
}: {
    children: React.ReactNode
}) {
    return (
        <main className="dark h-dvh overflow-hidden bg-background text-foreground [color-scheme:dark]">
            {children}
        </main>
    )
}
