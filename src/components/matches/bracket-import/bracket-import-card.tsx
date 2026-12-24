'use client'

import { ActionButton } from '@/components/common/action-button'
import { EnumSelect } from '@/components/common/enum-select'
import { Field } from '@/components/common/field'
import { fieldClass } from '@/components/common/field-class'
import type { Handoff } from '@/lib/bracket/handoff'
import { cleanTitle, shownName } from '@/lib/bracket/text'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { ODD_MIXED_LABEL, importSummary, isOddMixed, missingNtrpCount } from '@/lib/matches/bracket-import'
import { cn } from '@/lib/utils'

/** 「명단에 없음」의 값 — 선수 id(`p1`…)와 겹치지 않는다 */
const NOT_LISTED = 'none'

type Props = {
    handoff: Handoff
    meId: string | null
    onMeChange: (id: string | null) => void
    /** 빈 NTRP에 넣을 값 — 칸의 글자 그대로 */
    fill: string
    onFillChange: (text: string) => void
    withGames: boolean
    onWithGamesChange: (on: boolean) => void
    /** 가져올 수 없는 까닭 — 만들기 전에 미리 말한다 */
    blockers: string[]
    onCancel: () => void
}

/**
 * 「대진표에서 가져옴」 — 매칭 만들기 폼 맨 위의 카드(`/matches/new?from=bracket`). 무엇이 들어가는지 한 줄로 말하고,
 * 가져오기에만 있는 세 가지를 받는다: **명단에서 나**(그 줄은 비회원이 아니라 내 계정으로) · **빈 NTRP에 넣을 값**(매칭의 비회원은 NTRP가 필수다) ·
 * **대진 게임도 함께**(끄면 사람만 들어간다). 일시 · 코트 · 공개 범위는 아래 폼이 그대로 받는다.
 */
export function BracketImportCard({ handoff, meId, onMeChange, fill, onFillChange, withGames, onWithGamesChange, blockers, onCancel }: Props) {
    const { setup, result } = handoff
    const title = cleanTitle(setup.title)
    const missing = missingNtrpCount(setup, meId)
    const games = result.rounds.reduce((sum, round) => sum + round.games.length, 0)
    const options = [{ value: NOT_LISTED, label: '명단에 없음' }, ...setup.players.map((p) => ({ value: p.id, label: shownName(p.name) }))]

    return (
        <section aria-labelledby="bracket-import-title" className={cn(CARD_BASE, 'space-y-4 p-4 sm:p-5')}>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                    <h2 id="bracket-import-title" className={TYPO.h4}>대진표에서 가져옴</h2>
                    <p className={cn(TYPO.body2, 'break-keep wrap-anywhere')}>{title ? `${title} · ` : ''}{importSummary(handoff)}</p>
                </div>
                <ActionButton size="sm" variant="ghost" className="shrink-0" onClick={onCancel}>가져오기 취소</ActionButton>
            </div>

            {isOddMixed(setup) && (
                <p className={cn(TYPO.caption, 'break-keep')}>
                    남녀 수가 같지 않거나 성별을 적지 않은 복식은 종목이 「{ODD_MIXED_LABEL}」으로 들어갑니다(매칭에는 혼복으로 저장됩니다). 아래 종목 칸에서 바꿀 수 있습니다.
                </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
                <Field label="명단에서 나" message="고른 줄은 비회원이 아니라 내 계정으로 들어갑니다. 치지 않으면 「명단에 없음」으로 둡니다.">
                    <EnumSelect
                        value={meId ?? NOT_LISTED} options={options} ariaLabel="명단에서 나"
                        onValueChange={(value) => onMeChange(value === NOT_LISTED ? null : value)}
                    />
                </Field>
                {missing > 0 && (
                    <Field id="bracket-import-ntrp" label={`NTRP를 적지 않은 ${missing}명에게 넣을 값`} message="만든 뒤 참가자 표의 [수정]으로 한 명씩 고칠 수 있습니다.">
                        <input
                            id="bracket-import-ntrp" inputMode="decimal" autoComplete="off" className={fieldClass()}
                            value={fill} onChange={(e) => onFillChange(e.target.value)} aria-describedby="bracket-import-ntrp-message"
                        />
                    </Field>
                )}
            </div>

            <label className={cn(TYPO.body2, 'flex items-center gap-2 pointer-coarse:min-h-11')}>
                <input type="checkbox" checked={withGames} onChange={(e) => onWithGamesChange(e.target.checked)} />
                <span className="break-keep">대진 게임도 예정 게임으로 함께 넣기({games}게임)</span>
            </label>

            <p className={cn(TYPO.caption, 'break-keep')}>
                명단의 사람은 비회원 참가자로 들어갑니다. 회원인 분은 매칭을 만든 뒤 초대 링크에서 자기 이름을 골라 로그인 · 가입하면 그 자리와 대진을 이어받습니다.
            </p>

            {blockers.length > 0 && (
                <ul role="alert" className="space-y-1 text-body2 text-destructive">
                    {blockers.map((line) => <li key={line} className="break-keep wrap-anywhere">{line}</li>)}
                </ul>
            )}
        </section>
    )
}
