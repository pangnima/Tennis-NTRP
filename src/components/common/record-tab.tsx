'use client'

import Link from 'next/link'
import { CalendarPlus, CirclePlay, PencilLine } from 'lucide-react'
import { useEffect, useState } from 'react'

import { TennisBallMark } from '@/components/common/tennis-ball-mark'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { TYPO } from '@/lib/design/tokens'
import { MATCH_NEW_PATH, RECORD_NEW_PATH, RECORD_PATH } from '@/lib/nav-items'
import { setRecordSheetOpen, subscribeRecordSheetClose } from '@/lib/pwa/record-sheet'
import { cn } from '@/lib/utils'

/** 시트 첫 줄에 띄울 지금 치는 매칭 — 서버(`(main)/layout.tsx`)가 한 줄로 만들어 넘긴다 */
export type LiveMatchSummary = { title: string; when: string }

/**
 * 하단 탭 **가운데 칸**(12-15 오너 결정) — 페이지로 가지 않고 아래에서 **기록 시트**를 올린다.
 *
 * 누르면 노란 원이 살짝 눌렸다 튀고(`active`), 시트가 열려 있는 동안 공이 조금 돌아가 있다 — 손맛의 표시다
 * (`prefers-reduced-motion`이면 움직이지 않는다). 원은 48px, 줄 위로 16px 솟는다. 글자(「기록」)는 양옆 탭과
 * 같은 11px · 같은 자리에 서서 다섯 칸의 균형을 깨지 않는다(아이콘 자리 20px 안에 원을 얹고 위로만 넘긴다).
 *
 * 시트의 셋: ① **치는 중인 매칭이 있을 때만** 맨 위 — 그 매칭의 기록 화면(`/record`, `lib/games/live.ts`)
 * ② 「개인 기록 등록」 = 매칭 없이 친 경기(빈 폼 `RECORD_NEW_PATH`) ③ 「매칭 등록」(`MATCH_NEW_PATH`).
 * 고르면 시트를 닫고 그 주소로 간다 — 셸(`(main)/layout.tsx`)은 화면을 옮겨도 다시 그려지지 않아, 닫지 않으면 새 화면 위에 남는다.
 *
 * 열려 있는 동안은 `lib/pwa/record-sheet.ts`에 알린다 — 뒤로가기 가드(`ExitBackGuard`)가 그때는 종료 안내 대신
 * 시트를 먼저 닫는다(12-15). 가드가 「닫아라」고 부르면 같은 길로 닫힌다.
 *
 * **지금 치는 매칭이 있는 동안 공이 「지금 눌러서 기록하세요」 하고 부른다**(12-16 — 겉에서도 바로 알 수 있게):
 * ① 공 **오른쪽 위 라이브 점**(`live` 빨강 · 은은한 `animate-ping`, `prefers-reduced-motion`이면 멈춘다 ·
 * `aria-hidden` — 뜻은 공 안의 글자가 말한다) ② 공 **안쪽 가운데 「진행 중」** — 11px 굵은 글자를 테니스공 실밥
 * 사이에 앉히고 글자 뒤를 `bg-spot-solid/90` 알약으로 받쳐 실밥이 글자를 스치지 않게 한다(`whitespace-nowrap`)
 * ③ 공이 **2.8초에 한 번 통통 튄다**(`animate-ball-nudge` 3px · 착지에 살짝 납작해진다) + 같은 순간 **공 둘레로
 * 파동 한 줄이 번지며 사라진다**(`animate-ball-wave` 1.5배 · `border-live/40` — 라이트 테마에서 링이 돌아온 것처럼
 * 보이지 않게 진하기를 눌렀다). 12-16 오너: 이건 상태 표시가 아니라
 * **누르라고 손짓하는 모션**이라 한 주기의 앞 절반만 움직이고 나머지는 가만히 있는다(계속 흔들리면 장식으로 읽힌다).
 * 시트가 열려 있는 동안(`open`)은 **유도를 멈추고** 공이 -12도 돌아가 있는 것만 남긴다. 둘 다
 * `prefers-reduced-motion`이면 움직이지 않는다. 아래 글자는 **「기록」 그대로**(`{label}` — 12-16 오너: 「진행 중」을
 * 공 안으로 옮겨 다섯 칸의 글자 줄을 맞춘다), 공 바깥 강조 링은 **걷었다**(12-16 오너: 아래 글자와 붙어 어색했다).
 * 셋 다 `liveMatch`가 없으면 그리지 않는다.
 *
 * 튐은 **공 자신의 `transform`** 에 걸어도 손맛이 살아 있다 — Tailwind v4는 `-translate-y-4`·`-rotate-12`·
 * `active:scale-90`을 각각 `translate`·`rotate`·`scale` 개별 속성으로 내보내고, `transform`은 그 뒤에 합성되므로
 * 눌림·회전을 덮어쓰지 않는다.
 */
export function RecordTabButton({ label, liveMatch }: { label: string; liveMatch: LiveMatchSummary | null }) {
    const [open, setOpen] = useState(false)
    const close = () => setOpen(false)
    const live = liveMatch !== null

    useEffect(() => {
        setRecordSheetOpen(open)
        return () => setRecordSheetOpen(false)
    }, [open])
    useEffect(() => subscribeRecordSheetClose(() => setOpen(false)), [])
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
                    <span
                        className={cn(
                            'relative flex size-12 -translate-y-4 items-center justify-center rounded-full bg-spot-solid text-spot-foreground ring-4 ring-card',
                            'transition-transform duration-300 ease-out group-active:scale-90 motion-reduce:transition-none',
                            live && !open && 'animate-ball-nudge motion-reduce:animate-none',
                            open && '-rotate-12',
                        )}
                    >
                        <TennisBallMark className="size-12" />
                        {live && !open && (
                            <span
                                aria-hidden
                                className="absolute inset-0 animate-ball-wave rounded-full border-2 border-live/40 motion-reduce:hidden"
                            />
                        )}
                        {live && (
                            <span className="absolute inset-0 flex items-center justify-center">
                                <span className="rounded-full bg-spot-solid/90 px-0.5 py-0.5 text-micro font-bold whitespace-nowrap text-spot-foreground">
                                    진행 중
                                </span>
                            </span>
                        )}
                        {live && (
                            <span aria-hidden className="absolute -top-0.5 -right-0.5 flex size-2.5">
                                <span className="absolute inset-0 animate-ping rounded-full bg-live/50 motion-reduce:animate-none" />
                                <span className="relative size-2.5 rounded-full bg-live ring-2 ring-card" />
                            </span>
                        )}
                    </span>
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
