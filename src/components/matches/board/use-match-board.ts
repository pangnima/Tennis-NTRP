'use client'

import { reachable } from '@/lib/feedback/reachable'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { saveMatchBoardAction } from '@/lib/actions/matches'
import {
    applyLineup, applySaved, diffBoard, emptyRow, fromGames, isRowDirty, mergePool, rowUpsert, setScore, setSlot, staleKeys, swapTeam, syncBoard,
    validateBoard, validateRow, type BoardRow, type BoardState, type PoolPlayer,
} from '@/lib/games/board'
import { seatCount } from '@/lib/games/input'
import type { LineupGame } from '@/lib/games/lineup'
import type { Game, MatchType } from '@/types'

/** roster = 매칭 명단(회원 + 명단의 비회원, 0108) — 비회원은 명단에 넣어야 풀에 선다 */
type Input = { matchId: string; matchType: MatchType; games: Game[]; roster: PoolPlayer[] }
const without = (set: ReadonlySet<string>, key: string) => new Set([...set].filter((k) => k !== key))
/** 모두 저장 — 줄 키와 겹치지 않는 이름 */
const ALL = 'all'
const STALE_ROW = '다른 참가자가 먼저 고쳐 최신 기록으로 바꿨습니다. 확인한 뒤 다시 입력해 주세요.'

/**
 * 게임 보드의 상태 — 읽어 온 기준(loaded)과 고치는 줄(rows)을 함께 들고, 저장할 때는 차이만 보낸다.
 * **게임별 저장**: 줄 하나를 저장하면 그 줄의 기준만 서버가 돌려준 id·version으로 바뀌고 다른 줄의 입력은 남는다.
 * 새 게임 목록(저장 뒤 새로 그리기·다른 참가자의 저장·명단 변경)이 오면 `syncBoard`·`mergePool`로 병합한다 — 고치던 줄은 지키고 나머지는 서버 값.
 * 한 이벤트에서 여러 번 고칠 수 있는 자리라 갱신은 전부 함수형(`prev => …`)이다.
 *
 * **저장 중인 줄은 여럿일 수 있다**(`saving`, 12-24 — 코트 모드는 앞 줄을 보내자마자 다음 줄을 적는다). 값 하나로 들던 때는 앞 줄이 끝나며
 * 뒷줄의 「저장 중」까지 풀어 같은 새 게임이 두 번 들어갈 수 있었고, 앞 줄을 기다리는 동안의 Enter는 말없이 버려졌다.
 * **낡은 보드의 저장**(`stale` — 남이 먼저 고쳤거나 지웠다)은 최신 목록을 다시 받아 **그 줄만** 서버 값으로 바꾼다 — 다른 줄에 적던 스코어는 남는다.
 */
export function useMatchBoard(input: Input) {
    const { matchId, matchType } = input
    const size = seatCount(matchType)
    const [seen, setSeen] = useState(input.games)
    const [state, setState] = useState<BoardState>(() => {
        const first = fromGames(input.games, input.roster, matchType)
        return { loaded: first.rows, rows: first.rows }
    })
    const [pool, setPool] = useState<PoolPlayer[]>(() => fromGames(input.games, input.roster, matchType).pool)
    const [editing, setEditing] = useState<ReadonlySet<string>>(new Set())
    const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
    const [error, setError] = useState<string | null>(null)
    const [saving, setSaving] = useState<ReadonlySet<string>>(new Set())
    // 같은 줄을 두 번 보내지 않는다 — state는 다음 그리기에야 바뀌어 빠른 두 번 누름을 못 막는다
    const sending = useRef(new Set<string>())
    // 저장이 「낡았다」로 거절됐다 — 다음에 오는 서버 목록에서 남이 고친 줄을 서버 값으로 바꾼다
    const [resync, setResync] = useState(false)
    const router = useRouter()
    const [, startTransition] = useTransition()
    const begin = (key: string) => {
        sending.current.add(key)
        setSaving((prev) => new Set([...prev, key]))
    }
    const end = (key: string) => {
        sending.current.delete(key)
        setSaving((prev) => without(prev, key))
    }
    /** 낡은 보드 — 최신 목록을 받는다(도착하면 아래의 병합이 그 줄을 맞춘다) */
    const refetch = () => {
        setResync(true)
        router.refresh()
    }

    // 서버의 게임 목록이 바뀌면 병합한다(렌더 중 비교 — 이펙트로 한 박자 늦게 그리지 않는다)
    if (input.games !== seen) {
        const next = fromGames(input.games, input.roster, matchType)
        setSeen(input.games)
        const stale = resync ? new Set(staleKeys(state.rows, next.rows)) : new Set<string>()
        setState((prev) => syncBoard(prev, next.rows, editing, stale))
        if (resync) {
            setResync(false)
            setEditing((prev) => new Set([...prev].filter((k) => !stale.has(k))))
            if (stale.size > 0) {
                setRowErrors((prev) => ({ ...prev, ...Object.fromEntries([...stale].map((k) => [k, STALE_ROW])) }))
                setError(null)
            }
        }
        // 풀의 기준은 서버(명단)다 — 명단에서 빠진 비회원은 빠지고, 고치던 줄이 쓰는 사람만 남는다
        setPool((prev) => mergePool(prev, next.pool, state.rows))
    }

    const diff = useMemo(() => diffBoard(state.loaded, state.rows, pool), [state, pool])
    const changes = diff.upserts.length + diff.deletes.length

    // 저장하지 않고 떠나면 브라우저가 한 번 묻는다
    useEffect(() => {
        if (changes === 0) return
        const warn = (e: BeforeUnloadEvent) => e.preventDefault()
        window.addEventListener('beforeunload', warn)
        return () => window.removeEventListener('beforeunload', warn)
    }, [changes])

    const setRows = (fn: (rows: BoardRow[]) => BoardRow[]) => setState((prev) => ({ ...prev, rows: fn(prev.rows) }))
    const setRowError = (key: string, message: string | null) =>
        setRowErrors((prev) => {
            const rest = Object.fromEntries(Object.entries(prev).filter(([k]) => k !== key))
            return message ? { ...rest, [key]: message } : rest
        })

    /**
     * 줄 하나 저장. **보냈으면 true**(입력 검증에 걸리면 그 줄에 문구를 띄우고 false) — 코트 모드가 저장을 보낸 그 손짓 안에서
     * 다음 줄로 포커스를 옮긴다(`useCourtFocus`). 서버가 거절하면 `onFail`(포커스를 그 줄로 되돌린다)
     */
    function saveRow(row: BoardRow, onFail?: () => void): boolean {
        const invalid = validateRow(row, pool)
        setRowError(row.key, invalid)
        if (invalid) return false
        if (sending.current.has(row.key) || sending.current.has(ALL)) return false
        begin(row.key)
        startTransition(async () => {
            const result = await reachable<Awaited<ReturnType<typeof saveMatchBoardAction>>>(() => saveMatchBoardAction(matchId, { upserts: [rowUpsert(row, pool)], deletes: [] }))
            end(row.key)
            if (result.error) {
                setRowError(row.key, result.error)
                if (result.stale) refetch()
                return onFail?.()
            }
            setState((prev) => applySaved(prev, [row.key], result.rows, [], [row]))
            setEditing((prev) => without(prev, row.key))
        })
        return true
    }

    function saveAll() {
        const invalid = validateBoard(state.rows, pool)
        if (invalid) return setError(invalid)
        if (sending.current.size > 0) return
        const sent = state.rows.filter((r) => isRowDirty(state.loaded, r))
        const keys = sent.map((r) => r.key)
        setError(null)
        begin(ALL)
        startTransition(async () => {
            const result = await reachable<Awaited<ReturnType<typeof saveMatchBoardAction>>>(() => saveMatchBoardAction(matchId, diff))
            end(ALL)
            if (result.error) {
                if (result.stale) refetch()
                return setError(result.error)
            }
            setState((prev) => applySaved(prev, keys, result.rows, diff.deletes, sent))
            setEditing(new Set())
            setRowErrors({})
        })
    }

    /** 저장된 게임은 바로 지운다(확인 팝업이 묻는다) — 에러 문구를 돌려주면 팝업이 보여 준다 */
    async function deleteRow(row: BoardRow): Promise<string | null> {
        if (!row.id) return null
        const result = await reachable<Awaited<ReturnType<typeof saveMatchBoardAction>>>(() => saveMatchBoardAction(matchId, { upserts: [], deletes: [row.id!] }))
        if (result.error) {
            if (result.stale) refetch()
            return result.error
        }
        setState((prev) => ({ loaded: prev.loaded.filter((r) => r.id !== row.id), rows: prev.rows.filter((r) => r.key !== row.key) }))
        return null
    }

    return {
        rows: state.rows,
        loaded: state.loaded,
        pool,
        size,
        changes,
        editing,
        rowErrors,
        error,
        /** 저장 중인 줄의 키(모두 저장이면 `all`) · `busy` = 무엇이든 저장 중 */
        saving,
        busy: saving.size > 0,
        isSaving: (rowKey: string) => saving.has(rowKey) || saving.has(ALL),
        setSlot: (rowKey: string, index: number, key: string | null) => setRows((prev) => setSlot(prev, rowKey, index, key)),
        setScore: (rowKey: string, side: 't1' | 't2', value: string) => setRows((prev) => setScore(prev, rowKey, side, value)),
        swapTeam: (rowKey: string, team: 1 | 2) => setRows((prev) => swapTeam(prev, rowKey, team)),
        /** 새 줄은 바로 윗줄의 대진을 이어받는다(직접 기록 폼과 같은 규칙, 12-14) — 대진표 없이 치는 날 게임마다 선수를 다시 고르지 않는다 */
        addRow: () => setRows((prev) => [...prev, emptyRow(size, [...(prev[prev.length - 1]?.slots ?? Array(size).fill(null))])]),
        /** 새 줄 지우기 — 저장 전이라 묻지 않는다 */
        removeRow: (rowKey: string) => setRows((prev) => prev.filter((r) => r.key !== rowKey)),
        applyLineup: (games: LineupGame[]) => setRows((prev) => applyLineup(prev, games, size)),
        startEdit: (rowKey: string) => setEditing((prev) => new Set([...prev, rowKey])),
        /** [취소] — 읽은 값으로 되돌리고 보기 모드로 */
        cancelEdit: (rowKey: string) => {
            setState((prev) => ({
                ...prev,
                rows: prev.rows.map((r) => {
                    const saved = r.key === rowKey ? prev.loaded.find((l) => l.id === r.id) : undefined
                    return saved ? { ...saved, key: r.key } : r
                }),
            }))
            setEditing((prev) => without(prev, rowKey))
            setRowError(rowKey, null)
        },
        reset: () => {
            setState((prev) => ({ ...prev, rows: prev.loaded }))
            setEditing(new Set())
            setRowErrors({})
            setError(null)
        },
        saveRow,
        saveAll,
        deleteRow,
    }
}

export type MatchBoard = ReturnType<typeof useMatchBoard>
