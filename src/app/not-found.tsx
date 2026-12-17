import type { Metadata } from 'next'
import { Link } from '@/components/common/app-link'

import { actionButtonClass } from '@/components/common/action-button-class'
import { PhotoBackdrop } from '@/components/common/photo-backdrop'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 404 — 라인 밖으로 굴러가 펜스 구석에 멈춘 공 사진 위의 짧은 안내(12-10). 사진이 어두워 화면을 다크로 고정한다(랜딩·인증 화면과 같은 방식),
 * 공이 오른쪽 아래에 있어 글은 왼쪽 위 자리에 둔다. 막 값은 `lib/photos.ts`의 실측.
 * 버튼은 `/` 하나다. 로그인 회원은 미들웨어가 `/home`으로 보내고, 비로그인은 랜딩을 본다
 * (옛 버튼은 `/matches`라 비로그인이 로그인 화면으로 튕겼다).
 * 탭 제목은 루트 기본값(`ntrp.me — 테니스 매칭·경기 기록`)을 그대로 두지 않고 여기서 말한다(12-14 QA).
 */
export const metadata: Metadata = { title: '페이지를 찾을 수 없습니다' }

export default function NotFound() {
    return (
        <div className="dark relative flex min-h-dvh flex-col justify-center overflow-hidden bg-background p-6 text-foreground [color-scheme:dark] sm:p-12">
            <PhotoBackdrop slot="out404" decorative sizes="100vw" position="object-[80%_50%]" scrim="bg-linear-to-r from-background/80 via-background/50 to-background/10" />
            <div className="relative max-w-md space-y-4">
                <p className={cn(TYPO.display, 'tabular-nums')}>404</p>
                <h1 className={TYPO.h2}>라인 밖으로 나간 주소입니다</h1>
                <p className={cn(TYPO.body, 'break-keep')}>요청하신 페이지가 없거나 옮겨졌습니다.</p>
                <Link href="/" className={actionButtonClass({ variant: 'solid', size: 'lg', className: 'mt-2 px-6' })}>
                    처음으로
                </Link>
            </div>
        </div>
    )
}
