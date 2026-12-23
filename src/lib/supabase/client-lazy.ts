import type { createClient } from '@/lib/supabase/client'

export type BrowserClient = ReturnType<typeof createClient>

let pending: Promise<BrowserClient> | null = null

/**
 * 브라우저용 Supabase 클라이언트를 **쓸 때 받는다**(12-24).
 *
 * `@supabase/ssr` + supabase-js는 gzip 약 62KB다. 화면이 하는 일은 「치면 찾기」(회원 검색 · 코트명 후보 · 아이디 중복 확인)와
 * 사진 올리기뿐인데, 정적으로 import하면 그 칸이 있는 화면 열 곳(가입 · 기록 · 매칭 만들기 · 매칭룸 · 글쓰기 …)의 **첫 JS**에 통째로 실렸다.
 * 여기서 `import()`로 받으면 첫 화면은 가벼워지고, 조회는 어차피 타자를 모으는 동안(200~400ms) 기다리므로 늦어지지 않는다.
 * **클라이언트 컴포넌트는 `client.ts`를 직접 import하지 않는다**(타입만 `import type`) — 한 곳이라도 남으면 그 화면에는 그대로 실린다.
 *
 * 받지 못하면(연결 끊김) 다음 호출이 다시 시도한다 — 부르는 쪽은 실패를 「조회 실패」로 다룬다.
 */
export function loadBrowserClient(): Promise<BrowserClient> {
    pending ??= import('@/lib/supabase/client').then((m) => m.createClient()).catch((error: unknown) => {
        pending = null
        throw error
    })
    return pending
}
