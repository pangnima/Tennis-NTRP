'use client'

import { Shield } from 'lucide-react'
import { useState } from 'react'

import { chipClass, CHIP_ATTENTION } from '@/components/common/chip-class'
import { ProfileHubBody, type HubUser } from '@/components/common/profile-hub-body'
import { UnreadDot } from '@/components/common/unread-dot'
import { useShellSheet } from '@/components/common/use-shell-sheet'
import { UserAvatar } from '@/components/common/user-avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

const HUB_NAME = '내 메뉴'
/** 종과 같은 36px 상자 — 손가락 기기에서는 누름 영역만 44px로 넓힌다 */
const TRIGGER = "relative items-center gap-2 rounded-md transition-colors hover:bg-muted pointer-coarse:after:absolute pointer-coarse:after:-inset-1 pointer-coarse:after:content-['']"

/**
 * **내 허브**(12-25 오너 결정) — 헤더의 아바타가 여는 내 메뉴. 모바일 서랍(햄버거)이 하던 일과 헤더의 쪽지 아이콘 · 로그아웃을 이 한 장이 맡는다.
 *
 * **모바일은 바텀시트, PC는 팝오버** — 그릇만 다르고 내용은 같다(`ProfileHubBody`). 두 그릇을 다 그려 두고 폭으로 하나만 보인다
 * (`md:hidden` / `hidden md:inline-flex` — 기기를 묻는 스크립트가 없어 첫 그림부터 맞다). 열림 상태도 그릇마다 따로다.
 *
 * 안 읽은 쪽지가 있으면 아바타 오른쪽 위에 **점**(숫자가 아니다)이 서고, 버튼의 읽히는 이름이 그것을 말한다.
 * 시트가 열려 있는 동안은 뒤로가기가 종료 안내 대신 시트를 닫는다(`useShellSheet` — 기록 시트와 같은 길).
 * 화면이 바뀌면 닫힌 채로 다시 선다 — `Header`가 주소를 `key`로 준다(시트를 연 채 뒤로가기로 화면을 옮겨도 새 화면 위에 남지 않는다).
 */
export function ProfileHub({ user, unreadMessages }: { user: HubUser; unreadMessages: boolean }) {
    const [sheetOpen, setSheetOpen] = useState(false)
    const [popoverOpen, setPopoverOpen] = useState(false)
    useShellSheet(sheetOpen, setSheetOpen)

    const label = unreadMessages ? `${HUB_NAME} · 안 읽은 쪽지 있음` : HUB_NAME
    const avatar = (
        <span className="relative flex">
            <UserAvatar size="sm" name={user.name} nickname={user.nickname} image={user.profileImage} userId={user.id} />
            {unreadMessages && <UnreadDot className="absolute -top-0.5 -right-0.5" />}
        </span>
    )

    return (
        <>
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger aria-label={label} className={cn(TRIGGER, 'flex p-1 md:hidden')}>{avatar}</SheetTrigger>
                <SheetContent side="bottom" showCloseButton={false} className="max-h-[85dvh] gap-0 p-0">
                    <SheetTitle className="sr-only">{HUB_NAME}</SheetTitle>
                    <div className="relative overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                        <ProfileHubBody user={user} unreadMessages={unreadMessages} onNavigate={() => setSheetOpen(false)} />
                    </div>
                </SheetContent>
            </Sheet>

            <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                <PopoverTrigger aria-label={label} className={cn(TRIGGER, 'hidden h-9 px-2 md:inline-flex')}>
                    {avatar}
                    <span className={cn(TYPO.body2Strong, 'max-w-40 truncate')}>{user.name}</span>
                    {user.role === 'admin' && (
                        <span className={chipClass({ size: 'micro', className: CHIP_ATTENTION })}>
                            <Shield className="size-2.5" aria-hidden />
                            관리자
                        </span>
                    )}
                </PopoverTrigger>
                <PopoverContent align="end" sideOffset={8} aria-label={HUB_NAME} className="w-80 gap-0 p-4">
                    <ProfileHubBody user={user} unreadMessages={unreadMessages} onNavigate={() => setPopoverOpen(false)} />
                </PopoverContent>
            </Popover>
        </>
    )
}
