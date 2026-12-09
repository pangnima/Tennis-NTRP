import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * 표기의 회귀 가드(docs/design-system.md). 같은 뜻을 두 가지로 적으면 찾아 고칠 때 한쪽이 빠진다.
 * - 정사각형 크기는 `size-N` 하나(아이콘·아바타·점) — `w-N h-N` 쌍으로 적지 않는다(12-09에 31곳을 바꿨다)
 * - 진행 중 버튼 글자는 「저장 중...」 — 말줄임표 문자(…)가 아니라 마침표 셋이다
 * `components/ui`는 shadcn 생성물이라 예외다.
 */
const SRC = path.resolve(__dirname, '../..')

function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const p = path.join(dir, name)
        return statSync(p).isDirectory() ? walk(p) : [p]
    })
}

const files = walk(SRC).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.includes(`${path.sep}components${path.sep}ui${path.sep}`))

/** 줄 단위로 찾아 `파일:줄`을 돌려준다 */
function hits(re: RegExp): string[] {
    return files.flatMap((f) =>
        readFileSync(f, 'utf8').split('\n').flatMap((line, i) => (re.test(line) ? [`${path.relative(SRC, f)}:${i + 1}`] : [])),
    )
}

describe('표기', () => {
    it('정사각형은 size-N — 같은 값의 w-N h-N 쌍을 쓰지 않는다', () => {
        expect(hits(/(?:^|[\s"'`{(])(?:w-([\d.]+) h-\1|h-([\d.]+) w-\2)(?=[\s"'`})]|$)/)).toEqual([])
    })

    it('진행 중 글자는 「… 중...」 — 말줄임표 문자를 쓰지 않는다', () => {
        expect(hits(/중…/)).toEqual([])
    })
})
