import type { ReactNode } from 'react'

import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/** 열 제목 한 칸 — 좁은 자리에서 숨는 열은 행의 칸과 **같은 숨김 클래스**를 함께 준다(제목만 남으면 칸이 밀린다) */
export type HeadCell = string | { label: string; className: string }

type Props = {
    /** 열 제목 줄 — 행과 **같은 열 상수**(grid-template)를 받아야 칸이 맞는다. 표 모드에서만 보인다 */
    head?: { cols: string; labels: ReadonlyArray<HeadCell> }
    children: ReactNode
    className?: string
    /**
     * **묶음 목록** — 자식이 줄이 아니라 묶음(카드 한 장씩)일 때. 넓은 자리에서도 한 테두리로 묶지 않고 간격을 두고 쌓는다
     * (경기 결과: 묶음 하나가 카드 한 장). 묶음이 떨어져 있어 맨 위 한 줄의 열 제목은 두지 않는다 — `head`는 무시한다.
     */
    grouped?: boolean
    /**
     * **좁은 자리에서도 한 상자 목록** — 줄마다 카드를 세우지 않고, 표 모드와 같은 한 테두리 안에서 얇은 구분선으로 나눈다.
     * 글 목록처럼 줄이 짧고 수가 많은 곳에 쓴다(커뮤니티, 12-16 — 한 화면에 서는 줄이 두 배 가까이 는다).
     * 줄 자신은 이때 좁은 자리에서 테두리·둥글기·바탕을 걸지 않는다(행 컴포넌트가 `@max-4xl:`로만 장식을 건다).
     */
    compact?: boolean
    /**
     * 표의 이름 — 스크린리더가 「표, 매칭 목록」처럼 읽는다(12-16). 열 제목이 있는 표(`head`)에만 쓰인다.
     * 뜻은 `role="table"`·`role="row"`·`role="columnheader"`가 세우고, 이 이름이 그 표가 무엇인지 말한다.
     */
    label?: string
    /**
     * **표로 읽어 주기** — 행 컴포넌트가 `role="row"`·`role="cell"`을 달았을 때만 켠다(12-16).
     * 켜면 이 그릇이 `role="table"`, 열 제목 줄이 `role="row"` + `role="columnheader"`가 된다.
     * 줄이 링크 하나인 목록(랭킹)이나 아직 역할을 달지 않은 목록은 켜지 않는다 — 표인데 행이 없으면 스크린리더가 더 헷갈린다.
     */
    table?: boolean
}

/**
 * 표 모드의 밀도 — 좌우 20px · 칸 사이 16px · 행 높이 56px(좁은 자리의 `compact` 줄은 아래 `ROW_COMPACT`). 열 제목 줄·구분 줄·모든 행이 이 세 값을 읽는다.
 * 행마다 높이를 손으로 적지 않는다(48px 시절 "좁고 답답하다"는 피드백을 받았고, 고칠 곳이 네 군데였다).
 */
export const ROW_PAD = '@4xl:px-5'
export const ROW_GRID = '@4xl:grid @4xl:items-center @4xl:gap-x-4'
export const ROW_BOX = '@4xl:min-h-14 @4xl:py-2'
/**
 * `DataList compact`의 **좁은 자리 한 줄** — 위아래 10px · 좌우 12px · 줄 안의 두 줄 사이 4px(12-16). 카드 한 장(p-4)보다 줄이 낮아
 * 한 화면에 서는 줄이 두 배 가까이 는다(390px 실측 118 → 72px). 커뮤니티 글 목록·매칭 리스트가 함께 읽는다 — 행마다 손으로 적지 않는다.
 */
export const ROW_COMPACT = '@max-4xl:gap-1 @max-4xl:px-3 @max-4xl:py-2.5'
/**
 * 같은 2줄 줄의 **넉넉한 판**(12-24 — 홈) — 위아래 14px · 좌우 14px · 두 줄 사이 6px. 줄이 많아야 셋인 자리(홈의 「다가오는 내 매칭」 ·
 * 「나에게 맞는 매칭」)에서만 쓴다: 한 화면에 줄을 많이 세울 까닭이 없고 빽빽하면 답답하다. 목록 화면은 `ROW_COMPACT` 그대로.
 */
export const ROW_ROOMY = '@max-4xl:gap-1.5 @max-4xl:px-3.5 @max-4xl:py-3.5'

/**
 * 카드 모드의 행동 자리 — **행동이 1~2개면 머리 줄 오른쪽**(사진 32px = sm 버튼 32px라 카드가 커지지 않는다),
 * 3개 이상이면 맨 아래 행동 줄(경기 결과 카드). 카드를 2열 grid로 놓고:
 *   · 첫 칸(사람 등)은 1줄 왼쪽 · `CARD_WIDE`(둘째 줄 묶음)는 두 칸을 다 쓴다 · `CARD_HEAD_ACTION`(행동)은 1줄 오른쪽
 * DOM 순서는 표 순서 그대로라(행동이 마지막) 키보드 순서가 표와 같다. 모두 `@max-4xl:`라 표 모드에는 닿지 않는다.
 */
export const CARD_GRID = '@max-4xl:grid @max-4xl:grid-cols-[minmax(0,1fr)_auto] @max-4xl:items-center @max-4xl:gap-x-3 @max-4xl:gap-y-2'
export const CARD_WIDE = '@max-4xl:col-span-2'
export const CARD_HEAD_ACTION = '@max-4xl:col-start-2 @max-4xl:row-start-1'

/**
 * 목록의 그릇 — **놓인 자리가 넓으면 표, 좁으면 카드**(container query, 화면 폭이 아니라 자리의 폭을 본다).
 *   · 넓은 자리(896px 이상): 한 테두리 안에 구분선으로 나뉜 행 + 맨 위 열 제목 줄
 *   · 좁은 자리: 행마다 카드가 간격을 두고 쌓이고 열 제목은 숨는다 — 단 `compact`면 좁은 자리에서도 한 상자 목록이다
 *
 * 행은 `MatchCard`·`GameRow`처럼 자기 열 상수를 가진 컴포넌트다. 행마다 독립 grid라서 **열 폭은 전부 고정값이거나 fr**이어야
 * 한다(`auto`를 쓰면 내용 길이에 따라 행마다 칸이 어긋난다 — 한 번 겪은 정렬 문제의 원인).
 * 카드 전용 장식은 행이 `@max-4xl:`로만 건다: 표 모드에서 "걸었다가 지우는" 클래스 쌍을 두지 않는다.
 */
const LIST_BOX = '@4xl:overflow-hidden @4xl:rounded-lg @4xl:border @4xl:border-border @4xl:bg-card @4xl:shadow-card'
const LIST_TABLE = `@4xl:gap-0 @4xl:divide-y @4xl:divide-border ${LIST_BOX}`
/** `compact` — 표 모드의 상자를 좁은 자리에도 그대로 세운다(간격 0 · 얇은 구분선 · 한 테두리) */
const LIST_COMPACT = '@max-4xl:gap-0 @max-4xl:divide-y @max-4xl:divide-border @max-4xl:overflow-hidden @max-4xl:rounded-lg @max-4xl:border @max-4xl:border-border @max-4xl:bg-card @max-4xl:shadow-card'

export function DataList({ head, children, className, grouped = false, compact = false, label, table: asTable = false }: Props) {
    // 표로 읽는 것은 **요청한 목록만**이다 — 열 제목이 있고(`head`), 묶음 목록이 아니고, 행이 역할을 단 목록
    const table = asTable && !!head && !grouped
    return (
        <div className={cn('@container', className)}>
            <div
                role={table ? 'table' : undefined}
                aria-label={table ? label : undefined}
                className={cn('flex flex-col gap-3', !grouped && LIST_TABLE, compact && !grouped && LIST_COMPACT)}
            >
                {head && !grouped && (
                    // 표로 읽지 않는 목록은 예전처럼 머리를 읽어 주지 않는다(열 제목만 있고 표가 아닌 채로 두면 `aria-required-parent`·`empty-table-header`)
                    <div role={table ? 'row' : undefined} aria-hidden={table ? undefined : true} className={cn('hidden @4xl:py-3 @4xl:bg-muted/40', ROW_GRID, ROW_PAD, head.cols, TYPO.label)}>
                        {head.labels.map((cell, i) => (
                            <span key={i} role={table ? 'columnheader' : undefined} className={cn('truncate', typeof cell === 'string' ? undefined : cell.className)}>
                                {typeof cell === 'string' ? cell : cell.label}
                            </span>
                        ))}
                    </div>
                )}
                {children}
            </div>
        </div>
    )
}

/**
 * 묶음 목록(`grouped`)의 **이름표**(예: 「2026년 11월 · 14게임 9승 5패」) — 카드 밖에 서서 그 아래 묶음들을 한 덩어리로 가른다.
 * 바탕·테두리가 없고, 위쪽 여백이 묶음 사이 간격보다 넓어(12 + 16px) 달이 바뀌는 자리가 공간으로 보인다.
 */
export function DataListGroupLabel({ children, count }: { children: ReactNode; count?: string }) {
    return (
        <h2 className={cn(TYPO.body2Strong, 'flex items-baseline gap-2 px-1 pt-4 first:pt-0')}>
            {children}
            {count && <span className={cn(TYPO.caption, 'tabular-nums')}>{count}</span>}
        </h2>
    )
}
