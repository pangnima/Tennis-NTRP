import { CalendarPlus, Plus } from 'lucide-react'

import { ActionButton } from '@/components/common/action-button'
import type { ActionSize } from '@/components/common/action-button-class'
import { MATCH_NEW_PATH, NAV_LABEL, RECORD_PATH } from '@/lib/nav-items'

type NavCreateLinkProps = {
    collapsed?: boolean
    onNavigate?: () => void
    /** 사이드바는 md(36), 손가락으로 누르는 모바일 서랍은 lg(44) */
    size?: ActionSize
}

/**
 * 메뉴 맨 위의 두 버튼 — 게임을 남기는 두 길. [게임 기록하기]만 채움이고 [매칭 만들기]는 테두리다
 * (채움은 화면에 하나). 접힌 사이드바에서는 아이콘만(정사각) 둘. PC 사이드바와 모바일 서랍이 함께 쓴다.
 */
export function NavCreateLink({ collapsed = false, onNavigate, size = 'md' }: NavCreateLinkProps) {
    const shape = collapsed ? 'mx-auto flex' : 'w-full'
    return (
        <div className="space-y-2">
            <ActionButton href={RECORD_PATH} onClick={onNavigate} variant="solid" size={size} square={collapsed} aria-label={collapsed ? NAV_LABEL.record : undefined} className={shape}>
                <Plus className="size-4 shrink-0" aria-hidden />
                {!collapsed && NAV_LABEL.record}
            </ActionButton>
            <ActionButton href={MATCH_NEW_PATH} onClick={onNavigate} variant="outline" size={size} square={collapsed} aria-label={collapsed ? NAV_LABEL.newMatch : undefined} className={shape}>
                <CalendarPlus className="size-4 shrink-0" aria-hidden />
                {!collapsed && NAV_LABEL.newMatch}
            </ActionButton>
        </div>
    )
}
