import { BookOpen, ChevronRight, Search, Table2 } from 'lucide-react'

import { Link } from '@/components/common/app-link'
import { LIST_CARD, TYPO } from '@/lib/design/tokens'
import { GUIDE_OVERVIEW } from '@/lib/guide/content'
import { bracketNavItem, guideNavItem, NAV_LABEL } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

const STEPS = [
    { href: '/matches', icon: Search, title: '공개 매칭 보기', text: '열려 있는 매칭을 둘러보고 참가를 신청해요' },
    { href: bracketNavItem.href, icon: Table2, title: NAV_LABEL.bracket, text: '명단만 넣으면 대진표가 나와요' },
    { href: `${guideNavItem.href}#${GUIDE_OVERVIEW.id}`, icon: BookOpen, title: NAV_LABEL.guide, text: `「${GUIDE_OVERVIEW.title}」부터 읽어 보세요` },
] as const

/**
 * 홈 「다음으로 해 볼 일」(12-27, N-P1-8) — **첫 게임을 기록하기 전**의 회원에게, 「나에게 맞는 매칭」이 설 자리를 맡는 카드 하나.
 * 가입 직후에는 맞는 매칭(최근 90일의 내 게임이 재료다)이 통째로 없어 홈이 비어 보였다. 첫 게임을 기록하면 사라진다.
 * 줄은 커뮤니티 최근 글(`RecentPostLinks`)과 같은 모양 — 한 카드 안의 링크 줄 셋, 줄마다 누를 것은 하나다.
 */
export function HomeNextSteps() {
    return (
        <section className="space-y-3">
            <h2 className={TYPO.h3}>다음으로 해 볼 일</h2>
            <div className={cn(LIST_CARD, 'overflow-hidden')}>
                {STEPS.map(({ href, icon: Icon, title, text }) => (
                    <Link key={href} href={href} className="flex min-h-11 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
                        <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                        <span className="min-w-0 flex-1">
                            <span className={cn(TYPO.bodyStrong, 'block')}>{title}</span>
                            <span className={cn(TYPO.caption, 'block break-keep')}>{text}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                ))}
            </div>
        </section>
    )
}
