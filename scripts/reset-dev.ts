/**
 * dev(테스트) DB를 **통째로 비우고** 테스트 계정 53개를 다시 만든다 — 남자 26 · 여자 26 · 관리자.
 *
 *   남자01~26 = 아이디 `aaaa` `bbbb` … `zzzz`(4글자)     · 이메일 `<아이디>@dev.test`
 *   여자01~26 = 아이디 `aaaaa` `bbbbb` … `zzzzz`(5글자)  · 이메일 `<아이디>@dev.test`
 *   관리자     = 아이디 `admin`                            · 이메일 `admin@dev.test`
 *   비밀번호는 전부 `123123`. 번호와 글자는 순서대로 짝이다(01 = a … 10 = j … 26 = z).
 *
 * 실행 순서(셋 다 dev에서):
 *   1) npm run db:reset-dev            ← 이 파일. 모든 계정·매칭·게임·알림·코트를 지우고 계정을 만든다
 *   2) scripts/seed-dev.sql 실행        ← 견본 매칭 + 3달 치 기록(Supabase SQL Editor 또는 MCP execute_sql)
 *   3) npm run db:backfill-personal-ntrp ← 레이팅 캐시
 *
 * ⚠ **dev 전용이다.** `NEXT_PUBLIC_SUPABASE_URL`이 dev 프로젝트가 아니면 아무것도 하지 않고 끝낸다.
 * ⚠ 지우는 것은 **전부**다 — 테스트 계정이 아닌 계정(구글 로그인으로 만든 것 등)도 함께 사라진다.
 *    구글 계정은 dev에서 구글로 다시 로그인하면 새로 만들어진다(프로필 완성 화면부터).
 * 이메일이 `.test`인 이유: 실제로 존재할 수 없는 주소라 메일 발송을 켜도 남의 메일함으로 나가지 않는다
 * (가입 시험용 `@e2e.test`와 다른 도메인이라 `e2e-cleanup.sql`이 지우지 않는다).
 *
 * `123123`은 비밀번호 규칙(8자 + 영문·숫자·특수)에 맞지 않는다 — 관리자 API가 거절하면 임시 비밀번호로 만들고
 * 마지막에 그 사실을 출력한다. 그때는 아래 SQL 한 줄로 해시를 덮어쓴다(MCP execute_sql):
 *   update auth.users set encrypted_password = extensions.crypt('123123', extensions.gen_salt('bf')) where email like '%@dev.test';
 */
import { config } from 'dotenv'
config({ path: '.env.local' })

import { createClient } from '@supabase/supabase-js'

import { DEFAULT_AVATAR_PATHS } from '../src/lib/default-images'
import type { Database } from '../src/types/supabase'

const DEV_REF = 'xiwwbgltkbvxdzxxxoba'
const PASSWORD = '123123'
const TEMP_PASSWORD = 'Dev!reset-2026'
const NTRPS = ['1.0', '1.5', '2.0', '2.5', '3.0', '3.5', '4.0'] as const
const RACKETS = ['윌슨', '헤드', '요넥스', '바볼랏', ''] as const

type Account = { email: string; meta: Record<string, string> }

/** 번호(1~26)와 성별로 정해지는 프로필 — 난수가 없어 다시 돌려도 같다 */
function member(i: number, female: boolean): Account {
    const letter = String.fromCharCode(96 + i)
    const loginId = letter.repeat(female ? 5 : 4)
    const no = String(i).padStart(2, '0')
    const label = female ? '여자' : '남자'
    return {
        email: `${loginId}@dev.test`,
        meta: {
            login_id: loginId,
            name: `${label}${no}`,
            nickname: `${label}닉네임${no}`,
            gender: female ? 'female' : 'male',
            dominant_hand: i % 6 === 0 ? 'left' : 'right',
            tennis_start_date: `${2015 + ((i * 5) % 10)}-${String(((i * 7) % 12) + 1).padStart(2, '0')}-01`,
            ntrp: NTRPS[(i * 3 + (female ? 2 : 0)) % NTRPS.length],
            racket_brand: RACKETS[(i + (female ? 2 : 0)) % RACKETS.length],
            profile_image: DEFAULT_AVATAR_PATHS[(i + (female ? 10 : 0)) % DEFAULT_AVATAR_PATHS.length],
        },
    }
}

const ADMIN: Account = {
    email: 'admin@dev.test',
    meta: {
        login_id: 'admin', name: '관리자', nickname: '관리자', gender: 'male', dominant_hand: 'right',
        tennis_start_date: '2018-03-01', ntrp: '3.5', racket_brand: '', profile_image: DEFAULT_AVATAR_PATHS[0],
    },
}

async function main() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !key) throw new Error('환경변수 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY가 필요합니다.')
    if (!url.includes(DEV_REF)) throw new Error(`dev 프로젝트(${DEV_REF})가 아닙니다 — 아무것도 하지 않았습니다.`)
    const admin = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

    const must = async (what: string, run: PromiseLike<{ error: { message: string } | null }>) => {
        const { error } = await run
        if (error) throw new Error(`${what}: ${error.message}`)
    }

    // ── 1. 비운다 — 참조 순서대로(게임이 회원을 참조한다) ──
    await must('알림', admin.from('notifications').delete().not('id', 'is', null))
    await must('수정 기록', admin.from('game_edits').delete().not('id', 'is', null))
    await must('게임', admin.from('games').delete().not('id', 'is', null))
    await must('매칭', admin.from('matches').delete().not('id', 'is', null))
    // 커뮤니티 · 쪽지 · 신고(0125~0128) — 본문·댓글·비밀번호·쪽지·읽음은 cascade로 함께 지워진다
    await must('신고', admin.from('reports').delete().not('id', 'is', null))
    await must('글', admin.from('posts').delete().not('id', 'is', null))
    // 클럽(0151) — 명단 · 가입 신청 · 초대 토큰은 cascade로 함께 지워진다. 매칭 · 글(클럽 꼬리표)을 먼저 지운 뒤에
    await must('클럽', admin.from('clubs').delete().not('id', 'is', null))
    await must('대화', admin.from('conversations').delete().not('id', 'is', null))
    await must('차단', admin.from('user_blocks').delete().not('blocker_id', 'is', null))
    await must('코트 별칭', admin.from('court_aliases').delete().neq('key', ''))
    await must('코트', admin.from('courts').delete().not('id', 'is', null))

    // 올린 프로필 사진(Storage는 SQL로 지울 수 없다)
    const { data: folders } = await admin.storage.from('avatars').list('', { limit: 1000 })
    let removedFiles = 0
    for (const folder of folders ?? []) {
        const { data: files } = await admin.storage.from('avatars').list(folder.name, { limit: 100 })
        const paths = (files ?? []).map((f) => `${folder.name}/${f.name}`)
        if (paths.length > 0) {
            await admin.storage.from('avatars').remove(paths)
            removedFiles += paths.length
        }
    }

    // 로그인 계정 전부 → users 행(둘 사이에 FK가 없어 따로 지운다)
    let removedUsers = 0
    for (;;) {
        const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
        if (error) throw new Error(`계정 목록: ${error.message}`)
        if (data.users.length === 0) break
        for (const u of data.users) {
            const { error: delError } = await admin.auth.admin.deleteUser(u.id)
            if (delError) throw new Error(`계정 삭제: ${delError.message}`)
            removedUsers++
        }
    }
    await must('users', admin.from('users').delete().not('id', 'is', null))

    // ── 2. 만든다 — 프로필은 user_metadata로 넘기고 트리거 handle_new_user가 users 행을 만든다 ──
    const accounts = [
        ...Array.from({ length: 26 }, (_, k) => member(k + 1, false)),
        ...Array.from({ length: 26 }, (_, k) => member(k + 1, true)),
        ADMIN,
    ]
    let password = PASSWORD
    for (const account of accounts) {
        let { error } = await admin.auth.admin.createUser({ email: account.email, password, email_confirm: true, user_metadata: account.meta })
        if (error && password === PASSWORD && /password/i.test(error.message)) {
            // 규칙에 걸렸다 — 임시 비밀번호로 만들고 끝에서 알린다
            password = TEMP_PASSWORD
            ;({ error } = await admin.auth.admin.createUser({ email: account.email, password, email_confirm: true, user_metadata: account.meta }))
        }
        if (error) throw new Error(`계정 생성(${account.meta.login_id}): ${error.message}`)
    }

    // 눈여겨볼 계정 — 관리자 · 통계 비공개(남자25 = yyyy)
    await must('관리자 role', admin.from('users').update({ role: 'admin' }).eq('login_id', 'admin'))
    await must('통계 비공개', admin.from('users').update({ stats_hidden: true }).eq('login_id', 'yyyy'))

    const { count } = await admin.from('users').select('id', { count: 'exact', head: true })
    console.log(JSON.stringify({ removedUsers, removedFiles, created: accounts.length, usersNow: count, passwordNeedsSql: password !== PASSWORD }))
    if (password !== PASSWORD) console.log(`⚠ 비밀번호가 임시값이다 — 파일 머리의 SQL 한 줄로 '${PASSWORD}' 해시를 덮어쓴다.`)
}

main().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
})
