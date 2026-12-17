'use client'

import { ConfirmButton } from '@/components/common/confirm-button'
import { useActionRun } from '@/components/matches/use-action-run'
import { confirmMatchAction } from '@/lib/actions/matches'
import { CARD_BASE, CARD_EMPHASIS, TYPO } from '@/lib/design/tokens'
import type { ConfirmGuide } from '@/lib/matches/when'
import { cn } from '@/lib/utils'

type Props = {
    matchId: string
    /** 문구 · 기한이 지났나 · [최종 확정]을 주나(`confirmGuide`) — 서버가 저장된 게임으로 정한다 */
    guide: ConfirmGuide
    /** 보드에서 저장하지 않은 변경 수(`[모두 저장 (N)]`의 N) — 있으면 확정을 막는다 */
    unsaved: number
    /** 보드가 저장 중 */
    busy: boolean
    /** 확정한 뒤 갈 곳 — 「게임 기록하기」 화면은 매칭룸으로(확정된 매칭은 「치는 중」에서 빠져 그 화면이 빈 폼이 된다) */
    after?: string
}

/**
 * 게임 보드 아래 「기록 마무리」 줄(12-17) — 스코어를 넣은 바로 그 자리에서 다음 할 일을 말한다.
 * 매칭룸과 「게임 기록하기」 화면이 같이 쓴다. 전에는 [최종 확정]이 매칭룸 머리의 [수정] 옆에만 있어
 * 기록 화면에서 스코어를 넣은 호스트가 확정을 찾지 못했고, 참가자는 [수정]만 보여 무엇을 해야 하는지 몰랐다.
 *   · 호스트 = 강조 면 + 문구 + [최종 확정](노란 채움 — 이 화면에서 눌러야 할 것). 확인 팝업은 머리에 있던 것 그대로
 *   · 참가자 = 문구만(버튼 없음 — 잠그는 손은 호스트 하나, 0118)
 * **저장하지 않은 변경이 있으면 확정을 막는다** — 확정하면 저장 안 한 스코어는 사라지고 예정 게임은 지워진다.
 */
export function MatchConfirmBar({ matchId, guide, unsaved, busy, after }: Props) {
    const run = useActionRun()
    const blocked = guide.canConfirm && unsaved > 0
    return (
        <div className={cn(guide.canConfirm || guide.overdue ? CARD_EMPHASIS : CARD_BASE, 'flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3')}>
            <div className="min-w-0 flex-1 basis-64 space-y-1">
                <p className={cn(TYPO.body2, 'break-keep')}>{guide.text}</p>
                {blocked && <p className={cn(TYPO.body2Muted, 'break-keep')}>저장하지 않은 변경 {unsaved}건이 있습니다. 먼저 저장하거나 되돌려 주세요.</p>}
            </div>
            {guide.canConfirm && (
                <ConfirmButton
                    size="sm" variant="solid" title="매칭을 최종 확정할까요?" confirmLabel="최종 확정" disabled={blocked || busy}
                    description="확정하면 호스트를 포함해 누구도 게임을 추가하거나 고치거나 지울 수 없고, 되돌릴 수 없습니다. 스코어가 없는 예정 게임과 처리하지 않은 참가 신청은 지워집니다."
                    onConfirm={() => run(() => confirmMatchAction(matchId), after)}
                >
                    최종 확정
                </ConfirmButton>
            )}
        </div>
    )
}
