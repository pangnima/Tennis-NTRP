import { GENDER_SHORT_LABEL, HAND_LABEL } from '@/lib/profile/signup-fields'
import { UserAvatar } from '@/components/common/user-avatar'
import { chipClass, CHIP_NEUTRAL } from '@/components/common/chip-class'
import { DeletedBadge } from '@/components/common/deleted-badge'
import { TierIcon } from '@/components/common/tier-icon'
import { ProfileTierProgress } from '@/components/profile/profile-tier-progress'
import { ProfileSummaryRow, type ProfileSummary } from '@/components/profile/profile-summary-row'
import { ProfileEmptyGuide } from '@/components/profile/profile-empty-guide'
import { WinRateRing } from '@/components/stats/win-rate-ring'
import { RecentFormStrip } from '@/components/stats/recent-form-strip'
import { tierOfRung, TIER_LABELS, TIER_TEXT } from '@/lib/rating/tier'
import { derivePublicNtrp } from '@/lib/personal-matches/ntrp'
import { formatNtrp } from '@/lib/rating/display'
import { CARD_BASE } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'
import type { RecentFormResult } from '@/lib/analytics/form'
import type { User } from '@/types'
import type { ReactNode } from 'react'

type Props = {
    user: User
    /** 전적 요약 — 승률 링 + 보조 행. 통계를 볼 수 있을 때만(비공개·탈퇴면 없음) */
    summary?: ProfileSummary
    /** 최근 경기 폼 — W/L/D 박스 스트립 */
    recentForm?: RecentFormResult
    /** 경기로 움직인 NTRP와 지키고 있는 칸(기록을 재생한 결과) — 게임이 있을 때만. 있으면 티어 방패가 승률 링 자리를 맡는다 */
    personalRating?: { rating: number; rung: number; provisional: boolean }
    /** 본인 화면 — 0게임이면 [게임 기록하기] 안내를 그린다(남의 프로필에서는 내 일이 아니다) */
    self?: boolean
    /** 막 시작한 본인의 다음 목표 한 줄(「랭킹까지 2게임 남았습니다」) — 티어 막대 아래 */
    milestone?: string
    /** NTRP 칩 옆의 행동 자리 — 남의 프로필의 [쪽지]·[차단] */
    actions?: ReactNode
}

const handLabel: Record<User['dominantHand'], string> = { right: `${HAND_LABEL.right}잡이`, left: `${HAND_LABEL.left}잡이` }

export function MemberProfileHeader({ user, summary, recentForm, personalRating, self = false, milestone, actions }: Props) {
    const tier = personalRating ? tierOfRung(personalRating.rung) : null
    // 0게임이면 빈 승률 링(「–」·승 0 패 0)과 '0 게임' 줄을 그리지 않는다 — 본인에게는 안내 + CTA 하나
    const noGames = !!summary && summary.wins + summary.losses + summary.draws === 0
    // NTRP 배지: 경기로 움직인 값이 넘어오면 그 값(소수 2자리 — 홈과 같다), 없으면 공개 NTRP(1자리).
    // 값이 안 넘어오는 경우에 통계 비공개 회원의 남의 화면이 있다 — 캐시(개인 NTRP)가 새지 않게 `derivePublicNtrp`로 가입 값만 보인다
    const ntrpDisplay = personalRating ? formatNtrp(personalRating.rating, 2) : formatNtrp(derivePublicNtrp(user) ?? user.ntrp)

    return (
        <div className={cn(CARD_BASE, 'p-5 sm:p-6')}>
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6">
                {/* 왼쪽 히어로 — 경기로 움직인 NTRP가 있으면 티어 방패(+승패), 없으면 승률 링. 모바일=상단 중앙 */}
                {tier && personalRating ? (
                    <div className="flex flex-col items-center gap-1 shrink-0 self-center sm:self-auto">
                        <TierIcon rung={personalRating.rung} className="h-[100px] sm:h-[124px]" />
                        <span className={cn('text-body2 font-bold', TIER_TEXT[tier])}>{TIER_LABELS[tier]}</span>
                        {summary && (
                            <span className="text-caption tabular-nums">
                                <span className="text-win font-semibold">{summary.wins}승</span>{' '}
                                <span className="text-loss font-semibold">{summary.losses}패</span>
                                {summary.draws > 0 && <span> {summary.draws}무</span>}
                            </span>
                        )}
                    </div>
                ) : (
                    summary && !noGames && <WinRateRing wins={summary.wins} losses={summary.losses} draws={summary.draws} />
                )}

                {/* 정보 영역 */}
                <div className="w-full flex-1 min-w-0 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar size="lg" name={user.name} nickname={user.nickname} image={user.profileImage} userId={user.id} />
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                    {/* 이름은 서버가 만든 「닉네임(김*수)」(나는 실명) — 닉네임을 따로 다시 적지 않는다 */}
                                    <h1 className="text-h1 font-bold break-keep wrap-anywhere">{user.name}</h1>
                                    {user.deletedAt && <DeletedBadge />}
                                </div>
                                {/* 탈퇴자는 성별·주력손이 익명화되어 null이다 — 기본값('남 · 오른손')을 거짓으로 그리지 않는다(F-pre-8) */}
                                {!user.deletedAt && (
                                    <p className="text-body2 text-foreground">
                                        {GENDER_SHORT_LABEL[user.gender]} · {handLabel[user.dominantHand]}
                                    </p>
                                )}
                            </div>
                        </div>
                        {!user.deletedAt && (
                            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                                <span className={chipClass({ className: `${CHIP_NEUTRAL} tabular-nums` })}>
                                    NTRP {ntrpDisplay}
                                </span>
                                {actions}
                            </div>
                        )}
                    </div>

                    {personalRating && (
                        <div className="space-y-1">
                            <p className="text-caption font-medium text-muted-foreground">티어</p>
                            <ProfileTierProgress rating={personalRating.rating} rung={personalRating.rung} provisional={personalRating.provisional} />
                            {milestone && <p className="text-caption text-muted-foreground">{milestone}</p>}
                        </div>
                    )}

                    {noGames ? (
                        self && <ProfileEmptyGuide />
                    ) : (
                        <>
                            {summary && <ProfileSummaryRow {...summary} />}
                            {recentForm && (
                                <RecentFormStrip last10={recentForm.last10} currentStreak={recentForm.currentStreak} />
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    )
}
