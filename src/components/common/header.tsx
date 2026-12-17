'use client'

import { Link } from '@/components/common/app-link'
import { LogOut, PanelLeft, Shield } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { BrandLogo } from '@/components/common/brand-logo'
import { LogoutButton } from '@/components/common/logout-button'
import { MobileNav } from '@/components/common/mobile-nav'
import { useSidebar } from '@/components/common/sidebar-context'
import { UserAvatar } from '@/components/common/user-avatar'
import { MessageIconLink } from '@/components/messages/message-icon-link'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { chipClass, CHIP_ATTENTION } from '@/components/common/chip-class'
import { logoutAction } from '@/lib/actions/auth'
import { TYPO } from '@/lib/design/tokens'
import { HOME_PATH, NAV_LABEL, SETTINGS_PATH } from '@/lib/nav-items'
import type { NotificationInbox } from '@/lib/queries/notifications'
import { cn } from '@/lib/utils'

type UserDisplay = { id: string; name: string; nickname: string; role: string; profileImage?: string | null }

type HeaderProps = { userDisplay?: UserDisplay | null; userId?: string | null; inbox?: NotificationInbox | null; unreadMessages?: boolean }

/**
 * 전역 헤더 — 모바일: 서랍 · 로고 · 쪽지 · 알림 종 · 아바타 / PC: 사이드바 토글 · 쪽지 · 알림 종 · 내 정보 · 로그아웃.
 * 쪽지 아이콘은 안 읽은 쪽지가 있으면 점을 단다(숫자가 아니다).
 * 모바일의 로그아웃은 서랍으로 갔다(종 옆에서 잘못 누르기 쉬웠다). **「내 정보」는 PC·모바일 모두 여기 아바타가 맡는다**
 * (12-14 — 하단 탭의 다섯째가 통계로 바뀌었다. 모바일은 아바타만, PC는 아바타 + 이름).
 * 모바일의 로고는 서랍 옆 왼쪽이다 — 가운데 두면 344·360px에서 오른쪽 아이콘 셋과 겹친다.
 */
export function Header({ userDisplay = null, userId = null, inbox = null, unreadMessages = false }: HeaderProps) {
    const { collapsed, toggle } = useSidebar()

    return (
        <header className="relative min-h-14 border-b border-border-subtle bg-card flex items-center px-2 md:px-6 shrink-0 gap-3 pt-[env(safe-area-inset-top)]">
            <MobileNav userId={userId} />
            <ActionButton
                variant="ghost"
                size="md"
                square
                onClick={toggle}
                aria-label={collapsed ? '사이드바 펼치기' : '사이드바 접기'}
                aria-pressed={collapsed}
                className="hidden md:inline-flex"
            >
                <PanelLeft className="size-5" />
            </ActionButton>
            <Link href={userId ? HOME_PATH : '/'} aria-label="ntrp.me 홈" className="md:hidden flex min-h-11 items-center">
                <BrandLogo size="sm" />
            </Link>
            <div className="flex-1" />
            <nav aria-label="상단 메뉴" className="flex items-center gap-2">
                {userDisplay ? (
                    <>
                        <MessageIconLink unread={unreadMessages} />
                        {inbox && <NotificationBell inbox={inbox} />}
                        {/* 모바일은 아바타만(쪽지·종과 같은 36px 상자 + 누름 영역 44px), PC는 아바타 + 이름 + 관리자 칩 */}
                        <Link
                            href={SETTINGS_PATH}
                            className="relative flex items-center gap-2 rounded-md p-1 transition-opacity hover:opacity-80 pointer-coarse:after:absolute pointer-coarse:after:-inset-1 pointer-coarse:after:content-[''] md:p-0"
                        >
                            <UserAvatar size="sm" name={userDisplay.name} nickname={userDisplay.nickname} image={userDisplay.profileImage} userId={userId} />
                            <span className="sr-only">{NAV_LABEL.settings}</span>
                            <span className={cn(TYPO.body2Strong, 'hidden md:inline')}>{userDisplay.name}</span>
                            {userDisplay.role === 'admin' && (
                                <span className={chipClass({ size: 'micro', className: cn(CHIP_ATTENTION, 'hidden md:inline-flex') })}>
                                    <Shield className="size-2.5" />
                                    관리자
                                </span>
                            )}
                        </Link>
                        <form action={logoutAction} className="hidden md:block">
                            <LogoutButton variant="ghost" icon={<LogOut className="size-3.5" />} />
                        </form>
                    </>
                ) : (
                    // (main)에서 비로그인으로 그려지는 경우는 없어야 한다(미들웨어·게이트) — 방어로 랜딩과 같은 두 입구를 둔다.
                    // 12-17에 사용 가이드가 `(legal)`로 떠나 이 갈래로 오는 화면은 없다.
                    <div className="flex items-center gap-1.5">
                        <ActionButton href="/signup" size="md" className="hidden sm:inline-flex">회원가입</ActionButton>
                        <ActionButton href="/login" variant="solid" size="md">로그인</ActionButton>
                    </div>
                )}
            </nav>
        </header>
    )
}
