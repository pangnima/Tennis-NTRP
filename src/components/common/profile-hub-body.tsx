'use client'

import { BookOpen, CalendarRange, ChevronRight, LogOut, Mail, Settings, Shield, Table2, UserPlus } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import { PRESS_HEIGHT } from '@/components/common/action-button-class'
import { Link } from '@/components/common/app-link'
import { chipClass, CHIP_ATTENTION, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { LogoutButton } from '@/components/common/logout-button'
import { TennisBallMark } from '@/components/common/tennis-ball-mark'
import { UnreadDot } from '@/components/common/unread-dot'
import { UserAvatar } from '@/components/common/user-avatar'
import { ThemeToggle } from '@/components/theme/theme-toggle'
import { logoutAction } from '@/lib/actions/auth'
import { TYPO } from '@/lib/design/tokens'
import { FRIENDS_PATH } from '@/lib/friends/friend'
import { bracketNavItem, guideNavItem, MESSAGES_PATH, NAV_LABEL, SETTINGS_PATH } from '@/lib/nav-items'
import { memberLabel } from '@/lib/profile/mask-name'
import { weeklyHref } from '@/lib/reports/weekly'
import { cn } from '@/lib/utils'

/** 내 허브가 그리는 나 — 셸(`(main)/layout.tsx`)이 내 프로필 한 행으로 만든다. `tierLine`은 「골드 2」 또는 가입 값 「NTRP 3.5」 */
export type HubUser = { id: string; name: string; nickname: string; role: string; profileImage?: string | null; tierLine?: string | null }

type Entry = { href: string; label: string; icon: React.ElementType; dot?: boolean }

const RACKETS_PATH = '/profile/rackets'
const ADMIN_ROWS: Entry[] = [
    { href: '/admin/courts', label: '코트명 정리', icon: Shield },
    { href: '/admin/reports', label: '신고 관리', icon: Shield },
]

/**
 * **내 허브의 내용**(12-25) — 메뉴에서 물러난 것들이 모인 한 장. 모바일 바텀시트와 PC 팝오버가 같은 것을 그린다(`ProfileHub`).
 *   ① 나(아바타 · 이름 · 티어) + [내 정보 수정]
 *   ② 타일 넷 — 쪽지(안 읽은 것이 있으면 점) · 내 라켓 · 친구 초대 · 대진표 만들기
 *   ③ 줄 — 주간 리포트 · 사용 가이드 · 알림 · 계정 설정 (+ 관리자에게만 코트명 정리 · 신고 관리)
 *   ④ 테마 전환 · 로그아웃
 * 고르면 `onNavigate`로 그릇을 닫는다 — 셸은 화면을 옮겨도 다시 그려지지 않아, 닫지 않으면 새 화면 위에 남는다.
 */
export function ProfileHubBody({ user, unreadMessages, onNavigate }: { user: HubUser; unreadMessages: boolean; onNavigate: () => void }) {
    const admin = user.role === 'admin'
    const tiles: Entry[] = [
        { href: MESSAGES_PATH, label: NAV_LABEL.messages, icon: Mail, dot: unreadMessages },
        { href: RACKETS_PATH, label: '내 라켓', icon: TennisBallMark },
        { href: FRIENDS_PATH, label: '친구 초대', icon: UserPlus },
        { href: bracketNavItem.href, label: NAV_LABEL.bracket, icon: Table2 },
    ]
    const rows: Entry[] = [
        { href: weeklyHref(), label: '주간 리포트', icon: CalendarRange },
        { href: guideNavItem.href, label: NAV_LABEL.guide, icon: BookOpen },
        { href: `${SETTINGS_PATH}#push`, label: '알림 · 계정 설정', icon: Settings },
        ...(admin ? ADMIN_ROWS : []),
    ]

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
                <UserAvatar size="lg" name={user.name} nickname={user.nickname} image={user.profileImage} userId={user.id} />
                <div className="min-w-0 flex-1 space-y-1">
                    <p className={cn(TYPO.bodyStrong, 'truncate')}>{memberLabel({ name: user.name, nickname: user.nickname }, { self: true })}</p>
                    {(user.tierLine || admin) && (
                        <p className="flex flex-wrap items-center gap-1.5">
                            {user.tierLine && <span className={chipClass({ size: 'micro', className: cn(CHIP_NEUTRAL, 'tabular-nums') })}>{user.tierLine}</span>}
                            {admin && <span className={chipClass({ size: 'micro', className: CHIP_ATTENTION })}>관리자</span>}
                        </p>
                    )}
                </div>
                <ActionButton href={SETTINGS_PATH} onClick={onNavigate} size="sm">{NAV_LABEL.settings} 수정</ActionButton>
            </div>

            <ul className="grid grid-cols-2 gap-2">
                {tiles.map(({ href, label, icon: Icon, dot }) => (
                    <li key={href}>
                        <Link href={href} onClick={onNavigate} className="relative flex min-h-16 flex-col justify-between gap-2 rounded-lg bg-muted p-3 transition-colors hover:bg-accent">
                            <Icon className="size-5 text-muted-foreground" aria-hidden />
                            <span className={TYPO.body2Strong}>{label}</span>
                            {dot && <><UnreadDot className="absolute top-3 right-3 ring-muted" /><span className="sr-only">안 읽은 쪽지 있음</span></>}
                        </Link>
                    </li>
                ))}
            </ul>

            <ul className="-mx-1 flex flex-col">
                {rows.map(({ href, label, icon: Icon }) => (
                    <li key={href}>
                        <Link href={href} onClick={onNavigate} className={cn(PRESS_HEIGHT.lg, 'flex items-center gap-3 rounded-md px-3 text-body2 font-medium text-foreground transition-colors hover:bg-muted')}>
                            <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                            <span className="min-w-0 flex-1 truncate">{label}</span>
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                        </Link>
                    </li>
                ))}
            </ul>

            <div className="-mx-1 flex items-center gap-2 border-t border-border-subtle pt-3">
                <div className="min-w-0 flex-1"><ThemeToggle size="lg" /></div>
                <form action={logoutAction}>
                    <LogoutButton variant="ghost" size="lg" icon={<LogOut className="size-4" aria-hidden />} />
                </form>
            </div>
        </div>
    )
}
