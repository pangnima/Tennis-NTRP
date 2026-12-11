import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

/**
 * 규칙 지킴이 테스트(색·타이포·칩·칸·버튼·표기)가 함께 읽는 **앱 소스 목록** — 테스트 전용이다(앱은 import하지 않는다).
 * 테스트 파일과 `components/ui`(shadcn 생성물)는 뺀다. 경로는 `src` 기준의 `/` 구분.
 */
export const SRC = path.resolve(__dirname, '../../..')

export type SourceFile = { rel: string; text: string }

function walk(dir: string, acc: SourceFile[] = []): SourceFile[] {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        const rel = path.relative(SRC, full).split(path.sep).join('/')
        if (rel === 'components/ui') continue
        if (entry.isDirectory()) walk(full, acc)
        else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) acc.push({ rel, text: readFileSync(full, 'utf8') })
    }
    return acc
}

export const SOURCE_FILES: readonly SourceFile[] = walk(SRC)

/** 주석 줄 — 금지 예시를 적어 둔 설명은 사용이 아니다 */
export const isCommentLine = (line: string) => /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line)

/** 내용이 `re`에 걸리는 파일의 경로 */
export function filesMatching(re: RegExp, files: readonly SourceFile[] = SOURCE_FILES): string[] {
    return files.filter((f) => re.test(f.text)).map((f) => f.rel)
}

/** 줄 단위로 찾아 `파일:줄`을 돌려준다. `skip` = 건너뛸 파일, `comments: false` = 주석 줄 제외 */
export function lineHits(re: RegExp, opts: { skip?: readonly string[]; comments?: boolean } = {}): string[] {
    const { skip = [], comments = true } = opts
    return SOURCE_FILES.flatMap((f) => {
        if (skip.includes(f.rel)) return []
        return f.text.split('\n').flatMap((line, i) => ((!comments && isCommentLine(line)) || !re.test(line) ? [] : [`${f.rel}:${i + 1}`]))
    })
}
