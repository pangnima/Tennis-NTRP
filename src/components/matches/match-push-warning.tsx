import { BellOff } from 'lucide-react'
import { Link } from '@/components/common/app-link'

import { Notice } from '@/components/common/notice'
import { NOTICE_LINK } from '@/lib/design/tokens'
import { fetchHasPushDevice } from '@/lib/queries/notifications'

/**
 * 매칭룸의 알림 경고(오너 결정 12-15) — **알림을 받는 기기가 하나도 없는** 참가 회원에게만(계정 기준, `has_push_subscription`).
 * 매칭 변경·내일 매칭·경기 종료(자동 확정) 알림을 놓치면 **실제로 생기는 일**을 매칭룸에서 말한다(알림 설정 화면이 아니라).
 * 12-27 오너 결정 — 제도 · 약관 조항이 없는 말은 싣지 않는다(노쇼 제도가 생기면 그때 다시 적는다, `ROADMAP.md` 후보).
 * 켜는 곳은 내 정보의 「이 기기 알림」 하나다 — 그 카드가 기기 상태별 안내(아이폰 설치 · 막힘 · 미지원)를 맡는다.
 * 부르는 쪽이 「참가 회원 · 확정 전」을 고르고, 여기서는 기기 유무와 배포의 공개 키만 본다(키가 없으면 켤 수 없어 경고하지 않는다).
 */
export async function MatchPushWarning() {
    if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return null
    if (await fetchHasPushDevice()) return null
    return (
        <Notice tone="spot" icon={<BellOff aria-hidden className="mt-0.5 size-4 shrink-0 text-spot" />}>
            알림을 받는 기기가 없습니다. 매칭 변경 · 내일 매칭 · 경기 종료 소식을 놓치면 바뀐 일정을 모르거나, 틀린 스코어가 그대로 자동 확정될 수 있습니다.{' '}
            <Link href="/profile/settings#push" className={NOTICE_LINK}>알림 켜기</Link>
        </Notice>
    )
}
