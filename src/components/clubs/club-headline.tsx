import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'

import { chipClass, CHIP_ATTENTION, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { PageHeader } from '@/components/common/page-header'
import { ClubTitle } from '@/components/clubs/club-avatar'
import { CLUB_ROLE_LABEL, clubMemberCountLabel, isClubMember, type ClubStanding } from '@/lib/clubs/club'
import { clubRegionLabel } from '@/lib/clubs/regions'
import { TYPO } from '@/lib/design/tokens'
import type { Club } from '@/lib/queries/clubs'
import { cn } from '@/lib/utils'

/**
 * 클럽 화면의 머리 — 로고(0159 — 없으면 이름 첫 글자) · 이름 · 나와의 사이(역할 · 「승인 대기」) · 지역과 회원 수 · 소개. 버튼 줄은 화면이 넘긴다.
 * 클럽 밖 회원에게도 같은 머리가 보인다(공개 클럽) — 그 아래에 무엇을 보이느냐만 다르다.
 */
export function ClubHeadline({ club, standing, actions }: { club: Club; standing: ClubStanding; actions?: ReactNode }) {
    return (
        <PageHeader
            title={<ClubTitle clubId={club.id} name={club.name} logoUrl={club.logoUrl} />}
            badge={
                <span className="flex flex-wrap items-center gap-1.5">
                    {isClubMember(standing) && <span className={cn(chipClass(), CHIP_NEUTRAL)}>{CLUB_ROLE_LABEL[standing]}</span>}
                    {standing === 'applied' && <span className={cn(chipClass(), CHIP_ATTENTION)}>승인 대기</span>}
                    {!club.listed && <span className={cn(chipClass(), CHIP_NEUTRAL)}><Lock className="size-3" aria-hidden />비공개</span>}
                    {club.hidden && <span className={cn(chipClass(), CHIP_NEUTRAL)}>숨김</span>}
                </span>
            }
            info={`${clubRegionLabel(club.region)} · ${clubMemberCountLabel(club.memberCount)}`}
            note={club.intro && <p className={cn(TYPO.body2, 'whitespace-pre-line break-keep wrap-anywhere')}>{club.intro}</p>}
            actions={actions}
        />
    )
}
