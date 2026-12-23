'use client'

import type { UnifiedHeadToHead } from '@/lib/analytics/head-to-head'
import type { User } from '@/types'
import {
    Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue,
} from '@/components/ui/select'

type Props = {
    h2hList: UnifiedHeadToHead[]
    userMap: Map<string, User>
    value: string
    onChange: (key: string) => void
}

/** 회원 상대는 userId, 비회원 상대는 `name:<이름>`이 키다 */
export function h2hOpponentKey(h: UnifiedHeadToHead): string {
    return h.opponentUserId ?? `name:${h.opponentName}`
}

/**
 * 상대 선택 드롭다운 — 회원 / 비회원 두 그룹.
 * 칸의 이름은 **화면에 보이는 글자가 아니라 `aria-label`**으로 준다(12-16) — 열어 보기 전의 트리거에는 고른 값만 있어
 * 무엇을 고르는 칸인지 읽을 수 없었다(통계 카드 안에는 다른 선택 칸도 있다).
 * @base-ui Select.Value는 raw value를 표시하므로 value→label 매핑을 items로 넘긴다(드롭다운 표시와 동일한 라벨).
 */
export function H2HOpponentSelect({ h2hList, userMap, value, onChange }: Props) {
    const members = h2hList.filter((h) => h.opponentUserId !== null)
    const externals = h2hList.filter((h) => h.opponentUserId === null)
    const memberName = (h: UnifiedHeadToHead) => {
        const key = h.opponentUserId!
        return h.opponentName ?? userMap.get(key)?.name ?? key.slice(0, 8)
    }
    const memberLabel = (h: UnifiedHeadToHead) => `${memberName(h)} (${h.matches}게임)`
    const externalLabel = (h: UnifiedHeadToHead) => `${h.opponentName} (비회원 · ${h.matches}게임)`
    const items = [
        ...members.map((h) => ({ value: h2hOpponentKey(h), label: memberLabel(h) })),
        ...externals.map((h) => ({ value: h2hOpponentKey(h), label: externalLabel(h) })),
    ]
    // 고른 값은 이름과 꼬리(게임 수)로 갈라 그린다 — 칸이 좁으면 이름만 줄어들고 「(15게임)」은 남는다(12-24, 꼬리가 말줄임 없이 잘렸다)
    const picked = h2hList.find((h) => h2hOpponentKey(h) === value)
    const pickedName = picked ? (picked.opponentUserId ? memberName(picked) : picked.opponentName ?? '') : ''
    const pickedTail = picked ? (picked.opponentUserId ? `(${picked.matches}게임)` : `(비회원 · ${picked.matches}게임)`) : ''

    return (
        <Select value={value} onValueChange={(v) => v && onChange(v)} items={items}>
            <SelectTrigger aria-label="상대 선택" className="h-8 w-full min-w-0 bg-card text-body2 sm:w-72">
                <SelectValue placeholder="상대 선택" className="min-w-0">
                    {picked ? (
                        <>
                            <span className="min-w-0 truncate">{pickedName}</span>
                            <span className="shrink-0">{pickedTail}</span>
                        </>
                    ) : undefined}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                {members.length > 0 && (
                    <SelectGroup>
                        <SelectLabel className="text-caption text-muted-foreground">회원</SelectLabel>
                        {members.map((h) => (
                            <SelectItem key={h2hOpponentKey(h)} value={h2hOpponentKey(h)}>{memberLabel(h)}</SelectItem>
                        ))}
                    </SelectGroup>
                )}
                {externals.length > 0 && (
                    <SelectGroup>
                        <SelectLabel className="text-caption text-muted-foreground">비회원</SelectLabel>
                        {externals.map((h) => (
                            <SelectItem key={h2hOpponentKey(h)} value={h2hOpponentKey(h)}>{externalLabel(h)}</SelectItem>
                        ))}
                    </SelectGroup>
                )}
            </SelectContent>
        </Select>
    )
}
