'use server'

import { callRpc } from '@/lib/actions/call-rpc'
import type { ActionResult } from '@/lib/actions/result'
import { todayIsoKst } from '@/lib/format'
import { formStringName, formTension, validateRacket, validateStrungDate, type RacketForm } from '@/lib/rackets/racket'

/** 라켓 추가(`racketId` = null) · 수정 — 첫 라켓은 DB가 주력으로 세운다 */
export async function saveRacketAction(racketId: string | null, form: RacketForm): Promise<ActionResult> {
    const invalid = validateRacket(form, todayIsoKst())
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('save_racket', {
        p_racket_id: racketId,
        p_name: form.name.trim(),
        p_string_type: form.stringType,
        // 메인 · 크로스 두 칸을 한 글자로(12-24 — 「메인 / 크로스」 · 「54/50」, DB는 그대로)
        p_string_name: formStringName(form),
        p_tension: formTension(form),
        p_last_strung_at: form.lastStrungAt,
        p_target_games: Number(form.targetGames),
        p_target_days: Number(form.targetDays),
    }), '라켓을 저장하지 못했습니다.')
}

export async function setPrimaryRacketAction(racketId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('set_primary_racket', { p_racket_id: racketId }), '주력 라켓을 바꾸지 못했습니다.')
}

/** 교체 완료 — 기준일을 그날로 옮긴다(게임 수 · 날 수가 0부터 다시 센다) */
export async function markRacketRestrungAction(racketId: string, date: string): Promise<ActionResult> {
    const invalid = validateStrungDate(date, todayIsoKst())
    if (invalid) return { error: invalid }
    return callRpc((s) => s.rpc('mark_racket_restrung', { p_racket_id: racketId, p_date: date }), '교체를 기록하지 못했습니다.')
}

export async function addRacketLessonAction(racketId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('add_racket_lesson', { p_racket_id: racketId }), '레슨을 더하지 못했습니다.')
}

export async function deleteRacketLogAction(logId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_racket_log', { p_log_id: logId }), '이력을 지우지 못했습니다.')
}

export async function deleteRacketAction(racketId: string): Promise<ActionResult> {
    return callRpc((s) => s.rpc('delete_racket', { p_racket_id: racketId }), '라켓을 지우지 못했습니다.')
}
