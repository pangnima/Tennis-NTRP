import { winRateOf } from '@/lib/stats'
import {
    type WinLoss, type BundleWithPersonal, emptyWL, addOutcome, outcomeOf,
} from '@/lib/analytics/shared'

export type { WinLoss }

export type OpponentHandStats = Record<'right' | 'left', WinLoss>

// 손잡이 정보를 담은 userMap (회원 상대 보강용)
type HandUserMap = { userMap: Map<string, { dominantHand?: 'right' | 'left' }> }

/**
 * 경기를 상대 손잡이(오른손/왼손)별로 집계.
 * - 비회원 상대: 기록에 적힌 손잡이(opponentDominantHand) 사용
 * - 회원 상대: 그 칸이 비면 userMap의 프로필 손잡이로 보강
 * - 복식이면 각 상대의 손잡이를 개별 집계 (경기 결과는 모든 상대에 동일 반영)
 * - 손잡이 미상 상대는 집계에서 제외
 */
export function aggregateByOpponentHand(
    bundle: BundleWithPersonal & HandUserMap,
): OpponentHandStats {
    const result: OpponentHandStats = {
        right: emptyWL(),
        left: emptyWL(),
    }

    const resolveHand = (
        directHand?: 'right' | 'left',
        userId?: string,
    ): 'right' | 'left' | undefined => {
        const hand = directHand ?? (userId ? bundle.userMap.get(userId)?.dominantHand : undefined)
        return hand === 'right' || hand === 'left' ? hand : undefined
    }

    for (const pm of bundle.personalMatches) {
        const hand1 = resolveHand(pm.opponentDominantHand, pm.opponentUserId)
        if (hand1) addOutcome(result[hand1], outcomeOf(pm))

        const hand2 = resolveHand(pm.opponent2DominantHand, pm.opponent2UserId)
        if (hand2) addOutcome(result[hand2], outcomeOf(pm))
    }

    result.right.winRate = winRateOf(result.right.wins, result.right.losses) ?? 0
    result.left.winRate = winRateOf(result.left.wins, result.left.losses) ?? 0

    return result
}
