import { BentoTile } from '@/components/landing/bento-tile'
import { PhotoBackdrop } from '@/components/common/photo-backdrop'
import { TileLinks } from '@/components/common/tile-links'
import { TYPO } from '@/lib/design/tokens'
import { NAV_LABEL } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

/**
 * 막 — 좁은 화면은 글자가 타일 폭을 다 쓰므로 고르게 50%. 넓은 화면은 글자가 왼쪽에 있어 오른쪽(공)으로 갈수록 걷는다:
 * 본문(왼쪽 60% 안)은 50% 이상, 제목 끝(약 80%)도 35% 이상 — 큰 글자 3:1이 남는다(`lib/photos.ts`의 실측).
 */
const SCRIM = cn(
    'bg-background/50',
    'lg:bg-transparent lg:bg-linear-to-r lg:from-background/60 lg:via-background/50 lg:via-60% lg:to-background/20',
)

/**
 * 히어로 타일 — 클레이 코트 사진 위의 제목. 두 입구(로그인·회원가입)는 바로 옆(좁은 화면은 바로 아래)의 로그인 타일이 맡는다.
 * 글자 링크 하나 — 가입 없이 쓰는 공개 도구 `/bracket`의 입구(12-24: 랜딩에는 푸터의 작은 링크뿐이었다). 버튼이 아니라 글자 링크라 두 입구보다 앞서지 않는다.
 * 등장 모션이 없다 — 첫 화면의 제목은 처음부터 보여야 한다. 사진은 이 화면에서 가장 큰 그림이라 먼저 받는다.
 */
export function HeroTile({ className }: { className?: string }) {
    return (
        <BentoTile className={cn('flex min-h-64 flex-col lg:min-h-[34rem]', className)}>
            <PhotoBackdrop
                slot="hero"
                decorative
                preload
                sizes="(min-width: 1280px) 816px, (min-width: 1024px) 58vw, 100vw"
                position="object-[70%_50%]"
                scrim={SCRIM}
            />
            <div className="relative flex flex-1 flex-col justify-end p-5 pt-12 lg:justify-center lg:p-10">
                <h1 className={cn(TYPO.hero, 'break-keep')}>
                    오늘 경기한 기록,
                    <br />
                    전적으로 남기세요
                </h1>
                <p className={cn(TYPO.body, 'mt-4 max-w-md break-keep lg:mt-6')}>
                    친 게임의 스코어를 적으면 상대의 NTRP와 결과에 맞춰 내 NTRP가 게임마다 다시 매겨집니다. 함께 칠 사람은 매칭으로 모으세요.
                </p>
                <TileLinks links={[{ href: '/bracket', label: `가입 없이 ${NAV_LABEL.bracket}` }]} className="mt-2 lg:mt-3" />
            </div>
        </BentoTile>
    )
}
