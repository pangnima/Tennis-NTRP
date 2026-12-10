import type { ReactNode } from 'react'

import { DataList } from '@/components/common/data-list'
import { GameSessionBlock } from '@/components/games/game-session'
import { BentoTile } from '@/components/landing/bento-tile'
import { TileLinks, type TileLink } from '@/components/landing/tile-links'
import { MatchCard } from '@/components/matches/match-card'
import { TYPO } from '@/lib/design/tokens'
import { FIXTURE_MATCHES, FIXTURE_SESSION, FIXTURE_VIEWER_ID } from '@/lib/guide/fixtures'
import { MATCH_NEW_PATH, NAV_LABEL, RECORD_PATH } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

type TileProps = { enter?: 0 | 1 | 2 | 3 | 4; className?: string }
type ProofProps = TileProps & { title: string; body: string; label: string; links: readonly TileLink[]; children: ReactNode }

/**
 * 기능 타일 — 제목 · 설명 · 바로가기, 그 아래 **앱의 실제 화면 조각**(픽스처로 그린 컴포넌트). 조각은 타일 아래 가장자리에서
 * 잘린다: 화면을 들여다보는 창이지 타일 안의 또 다른 카드가 아니다(캡처가 아니라 테마·반응형이 공짜이고, 카드가 바뀌면 타입 검사가 잡는다).
 * `inert`가 클릭·포커스·접근성 트리를 끊으므로 sr-only 한 줄이 그림의 설명을 맡는다.
 */
function ProofTile({ title, body, label, links, enter, className, children }: ProofProps) {
    return (
        <BentoTile enter={enter} className={cn('flex flex-col', className)}>
            <div className="p-5 pb-3 lg:p-6 lg:pb-3">
                <h2 className={TYPO.h4}>{title}</h2>
                <p className={cn(TYPO.body2Muted, 'mt-1.5 max-w-md break-keep')}>{body}</p>
                <TileLinks links={links} className="mt-1" />
            </div>
            <p className="sr-only">{label}</p>
            <div inert aria-hidden className="pointer-events-none mt-auto h-56 select-none overflow-hidden px-5 lg:px-6">
                {children}
            </div>
        </BentoTile>
    )
}

/**
 * 「내가 만든 매칭」 줄은 바탕이 반투명 민트라 미리보기에서는 남이 만든 매칭으로 그린다 —
 * 랜딩을 보는 사람은 아직 아무 매칭도 만들지 않았다.
 */
const PREVIEW_MATCHES = FIXTURE_MATCHES.map((match) => ({ ...match, hosted: false }))

export function MatchProofTile(props: TileProps) {
    return (
        <ProofTile
            {...props}
            title="공개 · 비공개 매칭"
            body="함께 칠 사람을 목록에서 모으거나, 초대 링크 하나로 아는 사람끼리만 엽니다. 매칭 안에서도 같은 화면으로 기록합니다."
            label="매칭 목록의 카드 미리보기"
            links={[{ href: '/matches', label: NAV_LABEL.matches }, { href: MATCH_NEW_PATH, label: NAV_LABEL.newMatch }]}
        >
            <DataList>
                {PREVIEW_MATCHES.map((match) => <MatchCard key={match.id} match={match} />)}
            </DataList>
        </ProofTile>
    )
}

export function RecordProofTile(props: TileProps) {
    return (
        <ProofTile
            {...props}
            title="한 장으로 끝나는 기록"
            body="상대와 스코어를 한 화면에 넣으면 저장됩니다. 상대가 회원이 아니어도 기록할 수 있고, 틀리면 참가자 누구나 고칩니다."
            label="기록된 경기 묶음의 미리보기"
            links={[{ href: RECORD_PATH, label: NAV_LABEL.record }, { href: '/games', label: NAV_LABEL.games }]}
        >
            <DataList grouped>
                <GameSessionBlock session={FIXTURE_SESSION} viewerId={FIXTURE_VIEWER_ID} />
            </DataList>
        </ProofTile>
    )
}
