// 앱 아이콘 굽기 — `node scripts/build-icons.mjs` (Clean Court, 12-25)
// 딥 코트 그린 바탕 + 볼트 「n」 궤적 · 테니스공 + 흰 베이스라인. 도형은 로고와 같은 값(`src/lib/brand/logo-paths.ts`의 SYMBOL)이다 —
// 그 파일을 고치면 아래 SYMBOL도 함께 고친다. 색은 globals.css L1 팔레트의 court-700 · volt-300 · ink-0.
// 산출: src/app/icon.png(512) · apple-icon.png(180) · favicon.ico(16·32·48) · public/icons/icon-{192,512} · icon-maskable-{192,512}
import { writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const COURT = '#0d7a53'
const VOLT = '#d8f23b'
const LINE = '#ffffff'
const SYMBOL = {
    trail: { d: 'M24 91C30 60 40 42 49 44C57 46 53 88 67 90C76 91 82 81 86 72', width: 8.5 },
    ball: { cx: 84, cy: 40, r: 17.5, width: 5.5 },
    seams: [{ d: 'M67 41Q81 37 86 23', width: 4 }, { d: 'M82 57Q87 43 101 39', width: 4 }],
}

/** 심볼(120 좌표)을 scale배로 키워 (x, y)에 놓는다 */
function symbol(x, y, scale) {
    const { trail, ball, seams } = SYMBOL
    return `<g transform="translate(${x} ${y}) scale(${scale})" fill="none" stroke="${VOLT}" stroke-linecap="round" stroke-linejoin="round">
        <path d="${trail.d}" stroke-width="${trail.width}"/>
        <circle cx="${ball.cx}" cy="${ball.cy}" r="${ball.r}" stroke-width="${ball.width}"/>
        ${seams.map((s) => `<path d="${s.d}" stroke-width="${s.width}"/>`).join('')}
    </g>`
}

/** 보통 아이콘 — 심볼이 크게, 베이스라인은 아래 가장자리까지 */
const plain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="${COURT}"/>
    ${symbol(74, 62, 3.05)}
    <path d="M0 438H512M256 438V512" stroke="${LINE}" stroke-width="9" fill="none"/>
</svg>`

/** 마스커블 — 가운데 80% 안전 영역 안에 심볼과 베이스라인이 다 들어온다(원형 · 스퀘어클 마스크) */
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="${COURT}"/>
    ${symbol(126, 95, 2.1)}
    <path d="M92 340H420M256 340V388" stroke="${LINE}" stroke-width="7" stroke-linecap="round" fill="none"/>
</svg>`

const png = (svg, size) => sharp(Buffer.from(svg), { density: 300 }).resize(size, size).png().toBuffer()

/** ICO 그릇 — PNG를 그대로 담는다(비스타 이후 모든 브라우저가 읽는다) */
function ico(images) {
    const header = Buffer.alloc(6)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(images.length, 4)
    let offset = 6 + 16 * images.length
    const entries = images.map(({ size, data }) => {
        const e = Buffer.alloc(16)
        e.writeUInt8(size, 0); e.writeUInt8(size, 1)
        e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6)
        e.writeUInt32LE(data.length, 8); e.writeUInt32LE(offset, 12)
        offset += data.length
        return e
    })
    return Buffer.concat([header, ...entries, ...images.map((i) => i.data)])
}

const out = [
    ['src/app/icon.png', plain, 512], ['src/app/apple-icon.png', plain, 180],
    ['public/icons/icon-192x192.png', plain, 192], ['public/icons/icon-512x512.png', plain, 512],
    ['public/icons/icon-maskable-192x192.png', maskable, 192], ['public/icons/icon-maskable-512x512.png', maskable, 512],
]
for (const [file, svg, size] of out) await writeFile(file, await png(svg, size))
await writeFile('src/app/favicon.ico', ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(plain, size) })))))
process.stdout.write(`아이콘 ${out.length + 1}개를 구웠습니다\n`)
