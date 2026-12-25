'use client'

import { usePathname } from 'next/navigation'
import { PanelLeft } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { Link } from '@/components/common/app-link'
import { BrandLogo } from '@/components/common/brand-logo'
import { ProfileHub } from '@/components/common/profile-hub'
import type { HubUser } from '@/components/common/profile-hub-body'
import { useSidebar } from '@/components/common/sidebar-context'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { HOME_PATH } from '@/lib/nav-items'
import type { NotificationInbox } from '@/lib/queries/notifications'

type HeaderProps = { userDisplay?: HubUser | null; userId?: string | null; inbox?: NotificationInbox | null; unreadMessages?: boolean }

/**
 * 전역 헤더(12-25 개편) — 모바일: **로고 … 알림 종 · 내 아바타** 셋뿐 / PC: 사이드바 토글 … 알림 종 · 아바타 + 이름.
 *
 * 아바타는 「내 정보」로 가는 링크가 아니라 **내 허브**(`ProfileHub`)를 연다 — 모바일은 바텀시트, PC는 팝오버.
 * 모바일 서랍(햄버거) · 헤더의 쪽지 아이콘 · PC의 로그아웃 버튼은 그 안으로 갔다. 안 읽은 쪽지는 아바타 오른쪽 위의 점이 말한다
 * (숫자가 아니다 — PC는 사이드바의 「쪽지」 줄에도 같은 점이 선다).
 */
export function Header({ userDisplay = null, userId = null, inbox = null, unreadMessages = false }: HeaderProps) {
    const { collapsed, toggle } = useSidebar()
    const pathname = usePathname()

    return (
        <header className="relative min-h-14 border-b border-border-subtle bg-card flex items-center px-4 md:px-6 shrink-0 gap-3 pt-[env(safe-area-inset-top)]">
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
                        {inbox && <NotificationBell inbox={inbox} />}
                        {/* 화면이 바뀌면 닫힌 채로 다시 선다 — 시트를 연 채 뒤로가기로 옮겨 간 화면 위에 남지 않게 */}
                        <ProfileHub key={pathname} user={userDisplay} unreadMessages={unreadMessages} />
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
