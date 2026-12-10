import { DataList } from '@/components/common/data-list'
import { TierIcon } from '@/components/common/tier-icon'
import { GameSessionBlock } from '@/components/games/game-session'
import { MatchCard } from '@/components/matches/match-card'
import { TYPO } from '@/lib/design/tokens'
import type { GuideFlow } from '@/lib/guide/content'
import { FIXTURE_MATCHES, FIXTURE_NTRP, FIXTURE_SESSION, FIXTURE_VIEWER_ID } from '@/lib/guide/fixtures'
import { formatNtrp } from '@/lib/rating/display'
import { getTierProgress, TIER_LABELS, TIER_TEXT } from '@/lib/rating/tier'
import { cn } from '@/lib/utils'

const LABEL: Record<NonNullable<GuideFlow['preview']>, string> = {
    match: '매칭 목록의 카드 미리보기',
    record: '기록된 경기 묶음의 미리보기',
    tier: '티어와 점수 표시의 예시',
}

/** 「내가 만든 매칭」 줄은 바탕이 민트라 미리보기에서는 남이 만든 매칭으로 그린다(랜딩과 같다) */
const PREVIEW_MATCHES = FIXTURE_MATCHES.map((match) => ({ ...match, hosted: false }))

function TierSample() {
    const { tier, points } = getTierProgress(FIXTURE_NTRP)
    return (
        <div className="flex items-center gap-3 py-2">
            <TierIcon tier={tier} size={48} />
            <p className="flex flex-col">
                <span className={cn(TYPO.h3, 'tabular-nums')}>{TIER_LABELS[tier]} <span className={TIER_TEXT[tier]}>{points}P</span></span>
                <span className={cn(TYPO.caption, 'tabular-nums')}>예시 · NTRP {formatNtrp(FIXTURE_NTRP, 2)}</span>
            </p>
        </div>
    )
}

/**
 * 절 아래의 **실제 화면 조각** — 랜딩의 기능 타일과 같은 방식(픽스처로 그린 실제 컴포넌트, 캡처가 아니라 화면이 바뀌면 따라온다).
 * 목록 조각은 아래 가장자리에서 잘린다. `inert`가 클릭·포커스·읽기를 끊어 sr-only 한 줄이 설명을 맡는다.
 */
export function GuidePreview({ kind }: { kind: NonNullable<GuideFlow['preview']> }) {
    return (
        <>
            <p className="sr-only">{LABEL[kind]}</p>
            <div inert aria-hidden className={cn('pointer-events-none select-none overflow-hidden', kind !== 'tier' && 'max-h-52')}>
                {kind === 'match' && <DataList>{PREVIEW_MATCHES.map((match) => <MatchCard key={match.id} match={match} />)}</DataList>}
                {kind === 'record' && <DataList grouped><GameSessionBlock session={FIXTURE_SESSION} viewerId={FIXTURE_VIEWER_ID} /></DataList>}
                {kind === 'tier' && <TierSample />}
            </div>
        </>
    )
}
