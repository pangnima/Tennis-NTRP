import 'server-only'

import { sendNotification, WebPushError } from 'web-push'

import { fetchMemberLabels } from '@/lib/queries/member-labels'
import { createAdminClient } from '@/lib/supabase/admin'
import { DEFAULT_SITE_URL } from '@/lib/site-url'
import type { NotificationPayload, NotificationType } from '@/types'

import { withActorLabel } from './actor-label'
import { PUSH_TTL_SECONDS, buildPushMessage, isGoneStatus, isPushNotification, parsePushTargets } from './push'

/**
 * 웹 푸시 발송(PWA 2단계, 0129) — 발송 라우트(`/api/push/dispatch`)만 부른다.
 *
 * 흐름: 알림 INSERT → DB 트리거 `notifications_push_dispatch` → `pg_net` → 라우트 → 여기.
 * DB에서 받은 id를 **그대로 믿지 않고** service_role RPC `get_push_jobs`로 다시 읽는다 — 안 읽음 ∧ 푸시 대상 ∧
 * 받는 회원 활성 ∧ 구독 있음만 돌아온다. 푸시 서버가 404·410으로 답한 기기는 `prune_push_subscriptions`로 지운다.
 *
 * 설정(환경변수 — 비밀값은 `NEXT_PUBLIC_` 금지):
 *   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` 공개 키(브라우저의 구독에도 쓴다) · `VAPID_PRIVATE_KEY` 비밀 키
 *   - `VAPID_SUBJECT` 푸시 서버가 연락할 곳(`https:` 또는 `mailto:`) — 없으면 사이트 주소
 * 하나라도 없으면 보내지 않는다(`not_configured`) — 키를 넣기 전의 환경에서 라우트가 불려도 아무 일 없다.
 */
export type PushDispatchResult =
    | { status: 'not_configured' }
    | { status: 'done'; jobs: number; sent: number; failed: number; pruned: number; errors: number }

type VapidDetails = { subject: string; publicKey: string; privateKey: string }

function vapidDetails(): VapidDetails | null {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    const privateKey = process.env.VAPID_PRIVATE_KEY
    if (!publicKey || !privateKey) return null
    const subject = process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL
    return { subject, publicKey, privateKey }
}

export async function dispatchPush(ids: string[]): Promise<PushDispatchResult> {
    const vapid = vapidDetails()
    const admin = createAdminClient()
    if (!vapid || !admin) return { status: 'not_configured' }
    if (ids.length === 0) return { status: 'done', jobs: 0, sent: 0, failed: 0, pruned: 0, errors: 0 }

    const { data: jobs, error } = await admin.rpc('get_push_jobs', { p_ids: ids })
    if (error) throw new Error(`get_push_jobs: ${error.message}`)

    let sent = 0
    let failed = 0
    const gone = new Set<string>()

    // 잠금 화면에도 실명을 띄우지 않는다(12-15 밤) — 행위자는 라벨로. 받는 사람은 행위자가 아니다(`send_notifications`가 뺀다)
    const labels = await fetchMemberLabels(admin, (jobs ?? []).map((j) => j.actor_user_id), null)
    const sends = (jobs ?? []).flatMap((job) => {
        const notificationPayload = (job.payload ?? {}) as NotificationPayload
        // DB `get_push_jobs`가 이미 걸렀지만 한 겹 더 — 매칭 보드의 수정·삭제처럼 타입은 대상이나 이 건은 울리지 않는 알림이 있다(0137)
        if (!isPushNotification({ type: job.type as NotificationType, matchId: job.match_id, payload: notificationPayload })) return []
        const message = buildPushMessage({
            id: job.notification_id,
            type: job.type as NotificationType,
            payload: withActorLabel(notificationPayload, job.actor_user_id, labels),
            matchId: job.match_id,
            actorUserId: job.actor_user_id,
        })
        const payload = JSON.stringify(message)
        return parsePushTargets(job.subscriptions).map(async (target) => {
            try {
                await sendNotification(
                    { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
                    payload,
                    { vapidDetails: vapid, TTL: PUSH_TTL_SECONDS, timeout: 8000 },
                )
                sent += 1
            } catch (e) {
                failed += 1
                if (e instanceof WebPushError && isGoneStatus(e.statusCode)) gone.add(target.endpoint)
                else console.error('[push] 보내지 못함', e instanceof WebPushError ? e.statusCode : e)
            }
        })
    })
    await Promise.all(sends)

    let pruned = 0
    if (gone.size > 0) {
        const { data, error: pruneError } = await admin.rpc('prune_push_subscriptions', { p_endpoints: [...gone] })
        if (pruneError) console.error('[push] 사라진 구독을 지우지 못함', pruneError.message)
        else pruned = data ?? 0
    }

    // `errors` = 만료(410 · 404 — 지우면 되는 정상 흐름)가 아닌 실패. 라우트가 「한 통도 못 보냈다」를 가리는 데 쓴다
    return { status: 'done', jobs: jobs?.length ?? 0, sent, failed, pruned, errors: failed - gone.size }
}
