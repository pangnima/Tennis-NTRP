import { Lock } from 'lucide-react'

import { Link } from '@/components/common/app-link'
import { chipClass, CHIP_ATTENTION, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { ClubAvatar } from '@/components/clubs/club-avatar'
import { clubHref, clubMemberCountLabel } from '@/lib/clubs/club'
import { clubRegionLabel } from '@/lib/clubs/regions'
import { CARD_HOVER, TYPO } from '@/lib/design/tokens'
import type { Club } from '@/lib/queries/clubs'
import { cn } from '@/lib/utils'

/** 줄 끝의 칩 — 나와 이 클럽의 사이(「클럽장」 · 「가입함」 · 「승인 대기」). 기다리는 것만 눈에 띄는 톤이다 */
export type ClubRowBadge = { label: string; attention?: boolean }

/**
 * 클럽 목록의 한 줄 — 줄 전체가 그 클럽으로 가는 링크다. 내 클럽 · 클럽 찾기가 같은 줄을 쓴다.
 * 1줄 = 이름(+ 비공개 자물쇠) · 2줄 = 지역 · 회원 수 · 소개(한 줄로 줄인다).
 */
export function ClubRow({ club, badge }: { club: Club; badge?: ClubRowBadge | null }) {
    const meta = [clubRegionLabel(club.region), clubMemberCountLabel(club.memberCount), club.intro].filter(Boolean).join(' · ')
    return (
        <li>
            <Link href={clubHref(club.id)} className={cn(CARD_HOVER, 'flex min-h-14 items-center gap-3 px-4 py-3 md:px-5')}>
                <ClubAvatar clubId={club.id} name={club.name} logoUrl={club.logoUrl} />
                <span className="min-w-0 flex-1">
                    <span className="flex min-w-0 items-center gap-1.5">
                        <span className={cn(TYPO.body2Strong, 'min-w-0 truncate')}>{club.name}</span>
                        {!club.listed && <><Lock className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="sr-only">비공개</span></>}
                    </span>
                    <span className={cn(TYPO.caption, 'block truncate')}>{meta}</span>
                </span>
                {badge && <span className={cn(chipClass(), 'shrink-0', badge.attention ? CHIP_ATTENTION : CHIP_NEUTRAL)}>{badge.label}</span>}
            </Link>
        </li>
    )
}
