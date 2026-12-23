import { SYMBOL, WORDMARK } from '@/lib/brand/logo-paths'
import { qrPath } from '@/lib/og/qr-path'

import { CARD, CARD_SIZE, blockOffsets, clipName, layoutCard, type CardBlock, type CardPage } from './card-layout'
import { teamSize } from './players'
import { BRACKET_HOST, BRACKET_TAGLINE, BRACKET_URL, bracketSubtitle, bracketTitle, nameLookup, sidesLine } from './share-text'
import type { BracketGame, BracketResult, BracketSetup } from './types'

/**
 * 대진표 이미지를 **브라우저 캔버스**로 그린다(1080×1350 — 배치는 `card-layout.ts`).
 * 서버에서 그리지 않는 까닭: 명단이 서버로 가지 않는다는 약속을 지키고, 로그인 없는 그림 라우트는 누구나 부르는 연산 창구가 된다.
 * 색은 hex로 적지 않고 `.dark` 스코프의 역할 토큰을 읽는다 — 공유 카드 · 링크 미리보기와 같은 어두운 얼굴이다.
 */
const FAMILY = "'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', sans-serif"
const font = (weight: number, px: number) => `${weight} ${px}px ${FAMILY}`
const X = CARD.pad
const W = CARD_SIZE.width - CARD.pad * 2

type Theme = { background: string; foreground: string; muted: string; tile: string; spot: string; onSpot: string }
type Ctx = CanvasRenderingContext2D

function readTheme(): Theme {
    const probe = document.createElement('div')
    probe.className = 'dark'
    probe.hidden = true
    document.body.append(probe)
    const style = getComputedStyle(probe)
    const read = (name: string) => style.getPropertyValue(name).trim()
    const theme: Theme = {
        background: read('--background'), foreground: read('--foreground'), muted: read('--muted-foreground'),
        tile: read('--secondary'), spot: read('--spot-solid'), onSpot: read('--spot-foreground'),
    }
    probe.remove()
    return theme
}

type TextStyle = { weight: number; px: number; color: string; align?: CanvasTextAlign; max?: number; min?: number }

/** 한 줄 글자 — 넘치면 `min`까지 글자를 줄이고, 그래도 넘치면 폭에 맞춘다(`maxWidth`) */
function text(ctx: Ctx, value: string, x: number, y: number, { weight, px, color, align = 'left', max, min = px }: TextStyle) {
    let size = px
    ctx.font = font(weight, size)
    while (max !== undefined && size > min && ctx.measureText(value).width > max) {
        size -= 2
        ctx.font = font(weight, size)
    }
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(value, x, y, max)
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, color: string) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fillStyle = color
    ctx.fill()
}

/** 로고 — 화면의 `BrandLogo`와 같은 도형(`logo-paths.ts`) */
function drawLogo(ctx: Ctx, theme: Theme) {
    const symbol = 44
    ctx.save()
    ctx.translate(X, CARD.pad)
    ctx.scale(symbol / SYMBOL.size, symbol / SYMBOL.size)
    rounded(ctx, 0, 0, SYMBOL.size, SYMBOL.size, SYMBOL.badgeRadius, theme.spot)
    ctx.strokeStyle = theme.onSpot
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const stroke of [SYMBOL.trail, ...SYMBOL.seams]) {
        ctx.lineWidth = stroke.width
        ctx.stroke(new Path2D(stroke.d))
    }
    ctx.lineWidth = SYMBOL.ball.width
    ctx.beginPath()
    ctx.arc(SYMBOL.ball.cx, SYMBOL.ball.cy, SYMBOL.ball.r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    // 워드마크 — viewBox `3 13 364 59`(높이 = 대문자 높이)
    const scale = 20 / 59
    ctx.save()
    ctx.translate(X + symbol + 12, CARD.pad + (symbol - 20) / 2)
    ctx.scale(scale, scale)
    ctx.translate(-3, -13)
    const fill = (shapes: ReadonlyArray<{ d: string; evenodd?: boolean }>, color: string) => {
        ctx.fillStyle = color
        for (const shape of shapes) ctx.fill(new Path2D(shape.d), shape.evenodd ? 'evenodd' : 'nonzero')
    }
    fill(WORDMARK.ntrp, theme.foreground)
    fill(WORDMARK.me, theme.spot)
    ctx.beginPath()
    ctx.arc(WORDMARK.dot.cx, WORDMARK.dot.cy, WORDMARK.dot.r, 0, Math.PI * 2)
    ctx.fillStyle = theme.spot
    ctx.fill()
    ctx.restore()
}

function drawHead(ctx: Ctx, theme: Theme, setup: BracketSetup, result: Pick<BracketResult, 'rounds'>, page: number, pages: number) {
    drawLogo(ctx, theme)
    if (pages > 1) text(ctx, `${page + 1} / ${pages}`, X + W, CARD.pad + 22, { weight: 500, px: 26, color: theme.muted, align: 'right' })
    text(ctx, bracketTitle(setup), X, CARD.pad + 94, { weight: 700, px: 52, color: theme.foreground, max: W, min: 36 })
    const sub = [bracketSubtitle(setup, result), sidesLine(setup)].filter(Boolean).join('   ')
    text(ctx, sub, X, CARD.pad + 142, { weight: 500, px: 28, color: theme.muted, max: W, min: 22 })
}

function drawFoot(ctx: Ctx, theme: Theme, doubles: boolean) {
    const top = CARD_SIZE.height - CARD.pad - CARD.foot + 20
    const height = CARD.foot - 20
    rounded(ctx, X, top, W, height, 24, theme.tile)
    const qr = 128
    const left = X + 32
    const room = W - 64 - qr - 24
    text(ctx, BRACKET_TAGLINE, left, top + (doubles ? 42 : 54), { weight: 600, px: 30, color: theme.foreground, max: room })
    text(ctx, BRACKET_HOST, left, top + (doubles ? 88 : 104), { weight: 700, px: 36, color: theme.spot, max: room })
    if (doubles) text(ctx, '이름 순서는 포 · 백', left, top + 130, { weight: 500, px: 22, color: theme.muted, max: room })

    // QR — 밝은 상자에 어두운 칸(카메라가 읽는 쪽). 칸은 `qrcode`가 이 자리에서 만든다(밖으로 요청 없음)
    const box = { x: X + W - 16 - qr, y: top + (height - qr) / 2 }
    rounded(ctx, box.x, box.y, qr, qr, 12, theme.foreground)
    const code = qrPath(BRACKET_URL)
    ctx.save()
    ctx.translate(box.x, box.y)
    ctx.scale(qr / code.size, qr / code.size)
    ctx.fillStyle = theme.background
    ctx.fill(new Path2D(code.d))
    ctx.restore()
}

type RowCtx = { ctx: Ctx; theme: Theme; setup: BracketSetup; nameOf: (id: string) => string }

/** 게임 한 줄 — 이름표 │ 팀1(오른쪽 정렬) vs 팀2(왼쪽 정렬). 가운데의 vs를 기준으로 두 팀이 마주 본다 */
function drawGame({ ctx, theme, setup, nameOf }: RowCtx, game: BracketGame, label: string, y: number, pitch: number) {
    const height = pitch - 6
    const mid = y + height / 2
    rounded(ctx, X, y, W, height, 12, theme.tile)
    const grouped = setup.mode === 'group' && game.side !== undefined
    const labelWidth = grouped ? 236 : 132
    text(ctx, grouped ? `${label}  ${clipName(setup.sideNames[game.side ?? 0], 5)}` : label, X + 20, mid, { weight: 500, px: 24, color: theme.muted, max: labelWidth - 28 })
    const center = X + labelWidth + (W - labelWidth) / 2
    const room = (W - labelWidth) / 2 - 34 - 16
    const team = (ids: readonly string[]) => ids.map((id) => clipName(nameOf(id))).join(' · ')
    text(ctx, 'vs', center, mid, { weight: 500, px: 22, color: theme.muted, align: 'center' })
    text(ctx, team(game.team1), center - 34, mid, { weight: 600, px: 30, color: theme.foreground, align: 'right', max: room, min: 24 })
    text(ctx, team(game.team2), center + 34, mid, { weight: 600, px: 30, color: theme.foreground, align: 'left', max: room, min: 24 })
}

function drawBlock(row: RowCtx, block: CardBlock, top: number, single: boolean) {
    const { ctx, theme } = row
    let y = top
    if (!single) {
        text(ctx, `${block.round + 1}라운드`, X, y + CARD.roundHead / 2 - 2, { weight: 700, px: 28, color: theme.spot })
        y += CARD.roundHead
    }
    const pitch = single ? CARD.singleGame : CARD.game
    for (const game of block.games) {
        drawGame(row, game, single ? `${block.round + 1}게임` : `${game.court}코트`, y, pitch)
        y += pitch
    }
    block.rest.forEach((line, i) => {
        const mid = y + CARD.rest / 2
        if (i === 0) text(ctx, '휴식', X + 20, mid, { weight: 500, px: 24, color: theme.muted })
        text(ctx, line, X + 92, mid, { weight: 500, px: 26, color: theme.muted, max: W - 112 })
        y += CARD.rest
    })
}

function drawPage(page: CardPage, index: number, pages: number, row: Omit<RowCtx, 'ctx'>, result: Pick<BracketResult, 'rounds'>): HTMLCanvasElement {
    const canvas = document.createElement('canvas')
    canvas.width = CARD_SIZE.width
    canvas.height = CARD_SIZE.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('canvas unavailable')
    ctx.fillStyle = row.theme.background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    drawHead(ctx, row.theme, row.setup, result, index, pages)
    const top = CARD.pad + CARD.head
    blockOffsets(page).forEach((offset, i) => drawBlock({ ...row, ctx }, page.blocks[i], top + offset, page.single))
    drawFoot(ctx, row.theme, teamSize(row.setup.event) === 2)
    return canvas
}

const toBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('png failed'))), 'image/png')
})

/** 대진표 → PNG 여러 장(라운드 경계에서 넘긴다). 그리기 전에 쓸 글자의 글꼴 조각을 받아 둔다(조각 글꼴이라 안 받으면 기본 글꼴로 그려진다) */
export async function paintBracketCards(setup: BracketSetup, result: Pick<BracketResult, 'rounds'>): Promise<Blob[]> {
    const nameOf = nameLookup(setup)
    const letters = [bracketTitle(setup), bracketSubtitle(setup, result), BRACKET_TAGLINE, '라운드게임코트휴식이름순서는포백외명', ...setup.sideNames, ...setup.players.map((p) => nameOf(p.id))].join('')
    await Promise.all([500, 600, 700].map((weight) => document.fonts.load(font(weight, 30), letters))).catch(() => undefined)
    const theme = readTheme()
    const pages = layoutCard(result.rounds, nameOf)
    return Promise.all(pages.map((page, i) => toBlob(drawPage(page, i, pages.length, { theme, setup, nameOf }, result))))
}
