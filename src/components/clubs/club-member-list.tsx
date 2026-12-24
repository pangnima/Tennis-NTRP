import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { CARD_GRID, CARD_HEAD_ACTION, CARD_WIDE, DataList, ROW_BOX, ROW_GRID, ROW_PAD } from '@/components/common/data-list'
import { ClubMemberMenu } from '@/components/clubs/club-member-menu'
import { NtrpTierCell, PersonCell } from '@/components/matches/person-cells'
import { CLUB_ROLE_LABEL, clubMemberActions, type ClubStanding } from '@/lib/clubs/club'
import { TYPO } from '@/lib/design/tokens'
import type { ClubMember } from '@/lib/queries/clubs'
import { cn } from '@/lib/utils'

/** 표 모드의 열 — 회원 │ 역할 │ NTRP·티어 │ 관리. 열 제목 줄과 줄이 같은 상수를 읽는다 */
const MEMBER_COLS = '@4xl:grid-cols-[minmax(0,1fr)_5rem_8.5rem_3.5rem]'
const MEMBER_HEAD = { cols: MEMBER_COLS, labels: ['회원', '역할', 'NTRP · 티어', '관리'] } as const
const ROW_ONLY = '@max-4xl:px-3 @max-4xl:py-3'

/**
 * 클럽의 명단 — 클럽장 → 운영진 → 회원(같은 역할 안에서는 가입 순). **클럽 회원만 본다**(RLS).
 * 줄은 매칭 참가자 표와 같은 사람 칸(이름 · 성별 · NTRP · 티어)에 역할 칩을 더한 것이고, 좁은 자리에서는 한 상자 안의 2줄 줄로 선다(`DataList compact`).
 * 줄 끝의 「⋯」는 그 줄에 내가 할 수 있는 일이 있을 때만 선다(`clubMemberActions` — 내 줄 · 클럽장 줄에는 없다).
 */
export function ClubMemberList({ clubId, members, viewerId, standing }: { clubId: string; members: ClubMember[]; viewerId: string; standing: ClubStanding }) {
    return (
        <section className="space-y-3">
            <h2 className={TYPO.h3}>회원 {members.length}명</h2>
            <DataList head={MEMBER_HEAD} compact table label="클럽 회원">
                {members.map((member) => {
                    const isMe = member.id === viewerId
                    const actions = member.deleted ? [] : clubMemberActions(standing, member.role, isMe)
                    return (
                        <div key={member.id} role="row" className={cn(ROW_ONLY, CARD_GRID, ROW_GRID, ROW_PAD, ROW_BOX, MEMBER_COLS, isMe && 'bg-self/10')}>
                            <PersonCell person={member} role="cell" />
                            <div role="presentation" className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 @4xl:contents', CARD_WIDE)}>
                                <span role="cell" className="justify-self-start"><span className={cn(chipClass(), CHIP_NEUTRAL)}>{CLUB_ROLE_LABEL[member.role]}</span></span>
                                <NtrpTierCell person={member} role="cell" />
                            </div>
                            <div role="cell" className={cn('@4xl:justify-self-end', CARD_HEAD_ACTION)}>
                                {actions.length > 0 && <ClubMemberMenu clubId={clubId} userId={member.id} name={member.name} actions={actions} />}
                            </div>
                        </div>
                    )
                })}
            </DataList>
        </section>
    )
}
