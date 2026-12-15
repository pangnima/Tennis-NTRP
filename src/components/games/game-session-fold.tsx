'use client'

import { ChevronDown, ChevronUp } from 'lucide-react'
import { useId, useState, type MouseEvent, type ReactNode } from 'react'

import { ActionButton } from '@/components/common/action-button'

type Props = {
    /** 머리 줄의 내용 — 서버가 그린다(일시·경기장·칩·인원·매칭 제목·전적). flex 자식으로 바로 놓이도록 조각으로 받는다 */
    header: ReactNode
    /** 접었을 때 숨는 것 — 메모 줄 · 게임 줄 · 수정 기록 */
    children: ReactNode
    /** 처음부터 펼쳐 둘지 — `/games`는 맨 위(가장 최근) 묶음만 펼친다 */
    defaultOpen: boolean
    /** 읽어 주는 이름 — 「12.15 (화) 20:00~22:00」처럼 묶음을 가리키는 말(`sessionWhen`) */
    label: string
}

/**
 * 묶음 **하나를 접고 펴는 머리 줄**(12-15 오너 요청 — 세션이 쌓이면 스크롤이 길어져 2번째부터는 접는다).
 *
 * 머리 줄 아무 데나 눌러도 열리고 닫힌다. 다만 머리 줄 안의 **링크(매칭 제목)**·버튼은 제 몫의 클릭이라 토글에서 뺀다
 * (`closest('a, button')` — 서버가 그린 머리 줄에 이벤트를 달 수 없어 여기서 한 번에 가른다).
 * 상태를 드는 것은 이 컴포넌트뿐이고, 메모·게임 줄·수정 기록은 서버가 그린 것을 그대로 받는다(클라이언트 번들이 늘지 않는다).
 * 화살표는 늘 오른쪽 끝 — 좁은 자리에서는 첫 줄 오른쪽(전적 옆)에 선다.
 */
export function GameSessionFold({ header, children, defaultOpen, label }: Props) {
    const [open, setOpen] = useState(defaultOpen)
    const panelId = useId()
    const toggle = (e: MouseEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest('a, button')) return
        setOpen((v) => !v)
    }
    return (
        <>
            <div
                onClick={toggle}
                className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 bg-muted/60 px-4 py-2.5 transition-colors hover:bg-muted @4xl:px-5"
            >
                {header}
                <ActionButton
                    size="sm"
                    variant="ghost"
                    square
                    aria-expanded={open}
                    aria-controls={panelId}
                    aria-label={`${label} 게임 ${open ? '접기' : '펼치기'}`}
                    onClick={() => setOpen((v) => !v)}
                    className="@max-4xl:order-2"
                >
                    {open ? <ChevronUp className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                </ActionButton>
            </div>
            <div id={panelId} hidden={!open} className="divide-y divide-border border-t border-border">
                {children}
            </div>
        </>
    )
}
