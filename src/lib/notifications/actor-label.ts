/**
 * 알림의 이름 표기(12-15 밤) — 순수. 알림 행의 `payload.actorName`은 넣을 때의 실명(쪽지는 닉네임)이라 그대로 내보내지 않는다.
 * 행위자(`actor_user_id`)의 **지금 라벨**(「닉네임(김*수)」)로 바꾸고, 모르면 스냅샷을 가린다. 쓰이지 않는 호스트 실명(`hostName`)은 뺀다.
 * 비회원 이름(`guestName`·`claimedGuest`)은 그대로 — 가릴 실명이 아니다. 목록·종(클라이언트)·휴대폰 알림이 같은 값을 읽는다.
 */
import { maskName } from '@/lib/profile/mask-name'
import type { NotificationPayload } from '@/types'

export function withActorLabel(
    payload: NotificationPayload, actorUserId: string | null, labels: ReadonlyMap<string, string>,
): NotificationPayload {
    const out: NotificationPayload = { ...payload }
    delete out.hostName
    if (!out.actorName) return out
    const label = actorUserId ? labels.get(actorUserId) : undefined
    out.actorName = label ?? maskName(out.actorName)
    return out
}
