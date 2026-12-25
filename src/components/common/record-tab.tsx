'use client'

import { Link } from '@/components/common/app-link'
import { CalendarPlus, CirclePlay, PencilLine } from 'lucide-react'
import { useState } from 'react'

import { RecordTabBall } from '@/components/common/record-tab-ball'
import { useShellSheet } from '@/components/common/use-shell-sheet'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { LINK_HIT, TYPO, UNDERLINE_LINK } from '@/lib/design/tokens'
import { bracketNavItem, MATCH_NEW_PATH, NAV_LABEL, RECORD_NEW_PATH, RECORD_PATH } from '@/lib/nav-items'
import { cn } from '@/lib/utils'

/** 시트 첫 줄에 띄울 지금 치는 매칭 — 서버(`(main)/layout.tsx`)가 한 줄로 만들어 넘긴다 */
export type LiveMatchSummary = { title: string; when: string }

/**
 * 하단 탭 **가운데 칸**(12-15 오너 결정) — 페이지로 가지 않고 아래에서 **기록 시트**를 올린다.
 *
 * 누르면 노란 원이 살짝 눌렸다 튀고, 시트가 열려 있는 동안 공이 조금 돌아가 있다(`RecordTabBall`). 글자(「기록」)는 양옆 탭과
 * 같은 11px · 같은 자리에 서서 다섯 칸의 균형을 깨지 않는다(아이콘 자리 20px 안에 원을 얹고 위로만 넘긴다).
 *
 * 시트의 셋: ① **치는 중인 매칭이 있을 때만** 맨 위 — 그 매칭의 기록 화면(`/record`, `lib/games/live.ts`)
 * ② 「개인 기록 등록」 = 매칭 없이 친 경기(빈 폼 `RECORD_NEW_PATH`) ③ 「매칭 등록」(`MATCH_NEW_PATH`).
 * 그 아래 보조 글자 링크 하나 — 「대진표 만들기」(`/bracket`, 12-25: 메뉴에서 물러난 공개 도구의 입구. 내 허브에도 같은 타일이 있다).
 * 고르면 시트를 닫고 그 주소로 간다 — 셸(`(main)/layout.tsx`)은 화면을 옮겨도 다시 그려지지 않아, 닫지 않으면 새 화면 위에 남는다.
 *
 * 열려 있는 동안은 `lib/pwa/shell-sheet.ts`에 알린다(`useShellSheet`) — 뒤로가기 가드(`ExitBackGuard`)가 그때는 종료 안내 대신
 * 시트를 먼저 닫는다(12-15). 가드가 「닫아라」고 부르면 같은 길로 닫힌다.
 *
 * **지금 치는 매칭이 있는 동안 공이 「지금 눌러서 기록하세요」 하고 부른다**(12-16) — 라이브 점 · 공 안의 「진행 중」 · 통통 튐과 파동.
 * 그림과 움직임의 규칙은 `RecordTabBall`이 맡는다. 아래 글자는 **「기록」 그대로**(`{label}` — 12-16 오너: 「진행 중」을 공 안으로
 * 옮겨 다섯 칸의 글자 줄을 맞춘다), 버튼의 읽히는 이름은 「진행 중인 매칭 — 기록 메뉴」(보이는 「진행 중」·「기록」을 품는다).
 */
export function RecordTabButton({ label, liveMatch }: { label: string; liveMatch: LiveMatchSummary | null }) {
    const [open, setOpen] = useState(false)
    const close = () => setOpen(false)
    const live = liveMatch !== null

    useShellSheet(open, setOpen)
    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger
                render={
                    <button
                        type="button"
                        aria-label={live ? '진행 중인 매칭 — 기록 메뉴' : undefined}
                        className="group flex h-14 min-w-0 flex-col items-center justify-center gap-1 text-micro font-medium text-muted-foreground transition-colors"
                    />
                }
            >
                <span className="flex h-5 items-center justify-center">
                    <RecordTabBall live={live} open={open} />
                </span>
                <span className="whitespace-nowrap">{label}</span>
            </SheetTrigger>
            <SheetContent side="bottom" showCloseButton={false} className="gap-0 p-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <SheetHeader className="gap-1 p-5 pb-3">
                    <SheetTitle className={TYPO.h4}>무엇을 기록할까요?</SheetTitle>
                    <SheetDescription className={cn(TYPO.body2Muted, 'break-keep')}>
                        지금 친 경기를 바로 남기거나, 함께 칠 매칭을 엽니다
                    </SheetDescription>
                </SheetHeader>
                <div className="flex flex-col gap-1 px-3 pb-1">
                    {liveMatch && (
                        <SheetItem
                            href={RECORD_PATH}
                            icon={CirclePlay}
                            title="현재 진행 중인 매칭 기록"
                            description={[liveMatch.title, liveMatch.when].filter(Boolean).join(' · ')}
                            emphasis
                            onNavigate={close}
                        />
                    )}
                    <SheetItem
                        href={RECORD_NEW_PATH}
                        icon={PencilLine}
                        title="개인 기록 등록"
                        description="지난 경기를 매칭 없이 기록합니다"
                        onNavigate={close}
                    />
                    <SheetItem
                        href={MATCH_NEW_PATH}
                        icon={CalendarPlus}
                        title="매칭 등록"
                        description="일정과 코트를 정해 함께 칠 사람을 모읍니다"
                        onNavigate={close}
                    />
                </div>
                <p className={cn(TYPO.body2Muted, 'px-6 pt-3 pb-1 break-keep')}>
                    모임의 대진만 먼저 짜려면{' '}
                    <Link href={bracketNavItem.href} onClick={close} className={cn('text-foreground', UNDERLINE_LINK, LINK_HIT)}>{NAV_LABEL.bracket}</Link>
                </p>
            </SheetContent>
        </Sheet>
    )
}

type SheetItemProps = {
    href: string
    icon: React.ElementType
    title: string
    description: string
    /** 맨 위 「지금 치는 매칭」 — 노란 아이콘 원과 테두리로 한 줄만 강조한다 */
    emphasis?: boolean
    onNavigate: () => void
}

/** 시트의 한 줄 — 아이콘 원 │ 이름 + 한 줄 설명. 줄 전체가 링크다(손가락 기기에서 56px) */
function SheetItem({ href, icon: Icon, title, description, emphasis, onNavigate }: SheetItemProps) {
    return (
        <Link
            href={href}
            onClick={onNavigate}
            className={cn(
                'flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 transition-colors',
                emphasis ? 'border border-spot bg-spot-solid/15' : 'hover:bg-muted',
            )}
        >
            <span
                aria-hidden
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full',
                    emphasis ? 'bg-spot-solid text-spot-foreground' : 'bg-muted text-muted-foreground',
                )}
            >
                <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
                <span className={cn(TYPO.body2Strong, 'block break-keep')}>{title}</span>
                <span className={cn(TYPO.caption, 'mt-0.5 block truncate')}>{description}</span>
            </span>
        </Link>
    )
}
