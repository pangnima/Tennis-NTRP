// md → 단독 HTML. md가 정본이다 — md를 고치면 다시 돌린다(`npm run docs:html`).
// 사용: node scripts/docs-to-html.mjs docs/setup-and-release.md docs/setup-and-release.html
import { readFileSync, writeFileSync } from 'node:fs'

import { renderDocHtml } from './docs-html.mjs'

const [, , input, output] = process.argv
if (!input || !output) {
    console.error('사용: node scripts/docs-to-html.mjs <입력.md> <출력.html>')
    process.exit(1)
}
writeFileSync(output, renderDocHtml(readFileSync(input, 'utf8')))
console.log('ok', output)
