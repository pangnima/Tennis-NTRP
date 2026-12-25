'use client'

import { MemberMultiPicker } from '@/components/common/member-search/member-multi-picker'
import { FIELD_LABEL } from '@/components/common/field-class'
import type { MemberPick } from '@/components/common/member-search/member-pick-chips'
import { FriendGroupChips } from '@/components/friends/friend-group-chips'
import type { FriendGroupPicks } from '@/lib/friends/groups'

/** 한 번에 초대하는 상한 — `MatchInviteDialog`와 같다 */
const MAX_PICKS = 50

type Props = {
    viewerId: string
    picks: MemberPick[]
    onChange: (v: MemberPick[]) => void
    /** 친구가 든 내 그룹(0158) — 검색 위의 「친구 그룹」 칩. 없으면 그 줄이 없다 */
    groups?: FriendGroupPicks[]
}

/**
 * 매칭 만들기의 회원 초대(선택) — 호스트가 부른 회원은 신청 없이 바로 참가자. 수정 화면에는 없다(매칭 화면의 [회원 초대]).
 * 「친구 그룹」 칩(0158)을 누르면 그 그룹을 한 번에 고른다 — 검색으로 고른 사람과 같은 목록에 선다.
 */
export function MatchInviteField({ viewerId, picks, onChange, groups = [] }: Props) {
    return (
        <div>
            <p className={FIELD_LABEL}>회원 초대 (선택)</p>
            {groups.length > 0 && <div className="mb-3"><FriendGroupChips groups={groups} picks={picks} onChange={onChange} max={MAX_PICKS} /></div>}
            <MemberMultiPicker selfUserId={viewerId} picks={picks} onChange={onChange} max={MAX_PICKS} picksLabel="초대할 회원" />
            <p className="mt-2 text-caption text-muted-foreground break-keep">
                호스트가 초대한 회원은 신청 없이 바로 참가자가 됩니다. 만든 뒤에도 매칭 화면에서 초대하거나 링크를 보낼 수 있습니다.
            </p>
        </div>
    )
}
