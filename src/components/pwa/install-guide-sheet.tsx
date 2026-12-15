'use client'

import { ActionButton } from '@/components/common/action-button'
import { actionButtonClass } from '@/components/common/action-button-class'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { TYPO } from '@/lib/design/tokens'
import { IOS_INSTALL_GUIDE } from '@/lib/pwa/install'
import { cn } from '@/lib/utils'

/**
 * 아이폰 설치 안내 시트(12-15) — 사파리에는 설치를 여는 버튼이 없어서 「공유(□↑) → 홈 화면에 추가」를 글로 보여 준다.
 * [앱 설치](아이폰은 [설치 방법 보기])를 **누른 뒤에만** 열린다 — 스스로 뜨는 팝업은 두지 않는다(오너 결정 12-15).
 * 아래에서 올라오는 시트 하나: 제목·한 줄 → 번호 붙은 순서 넷 → 가이드로 가는 글자 링크와 [닫기].
 */
export function InstallGuideSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent
                side="bottom"
                showCloseButton={false}
                className="gap-0 p-0 pb-[max(1rem,env(safe-area-inset-bottom))]"
            >
                <SheetHeader className="gap-1 p-5 pb-0">
                    <SheetTitle className={cn(TYPO.h4, 'break-keep')}>{IOS_INSTALL_GUIDE.title}</SheetTitle>
                    <SheetDescription className={cn(TYPO.body2Muted, 'break-keep')}>{IOS_INSTALL_GUIDE.summary}</SheetDescription>
                </SheetHeader>
                <ol className="space-y-3 px-5 py-4">
                    {IOS_INSTALL_GUIDE.steps.map((step, i) => (
                        <li key={step.title} className="flex items-start gap-3">
                            <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-caption font-semibold text-foreground tabular-nums">
                                {i + 1}
                            </span>
                            <div className="min-w-0">
                                <p className={cn(TYPO.body2Strong, 'break-keep')}>{step.title}</p>
                                <p className={cn(TYPO.caption, 'mt-0.5 break-keep')}>{step.body}</p>
                            </div>
                        </li>
                    ))}
                </ol>
                <div className="flex items-center justify-between gap-2 border-t border-border p-4">
                    {/* 가이드 절 「알림과 앱 설치」의 앵커(`PUSH_GUIDE_ID`) — 가이드 본문을 이 조각에 끌어오지 않으려고 주소만 적는다 */}
                    <ActionButton href="/guide#notifications" size="sm" variant="ghost">가이드에서 더 보기</ActionButton>
                    <SheetClose className={actionButtonClass({ size: 'sm' })}>닫기</SheetClose>
                </div>
            </SheetContent>
        </Sheet>
    )
}
