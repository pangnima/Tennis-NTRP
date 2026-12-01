/** 인증 화면의 가로 구분선 — 「또는」. 로그인·가입이 같은 것을 그린다 */
export function AuthDivider({ children = '또는' }: { children?: string }) {
    return (
        <div className="flex items-center gap-3 text-caption text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {children}
            <span className="h-px flex-1 bg-border" />
        </div>
    )
}
