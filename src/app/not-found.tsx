import Link from 'next/link'
import { actionButtonClass } from '@/components/common/action-button-class'

/**
 * 404 — 버튼은 `/` 하나다. 로그인 회원은 미들웨어가 `/home`으로 보내고, 비로그인은 랜딩을 본다
 * (옛 버튼은 `/matches`라 비로그인이 로그인 화면으로 튕겼다, 12-10).
 */
export default function NotFound() {
    return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center p-6">
            <p className="text-display font-extrabold text-muted-foreground">404</p>
            <h1 className="text-h2 font-bold">페이지를 찾을 수 없습니다</h1>
            <p className="text-muted-foreground">요청하신 페이지가 존재하지 않거나 이동되었습니다.</p>
            <Link
                href="/"
                className={actionButtonClass({ variant: 'solid', size: 'md', className: 'mt-2' })}
            >
                처음으로
            </Link>
        </div>
    )
}
