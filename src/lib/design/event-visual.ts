import type { ElementType } from 'react'

/**
 * 사건 아이콘의 톤(docs/design-system.md §6.4) — 알림 줄과 매칭 댓글의 자동 댓글이 같은 표를 읽는다.
 * **아이콘이 "무슨 일"을, 색이 "나에게 어떤 일"을 말한다.** 색은 이미 있는 역할 넷뿐이다
 * (뜻은 `Notice`의 톤과 같다 — spot = 주의·대기, win = 완료). 이모지는 쓰지 않는다: 기기마다 그림이 다르고 토큰의 색을 따르지 않는다.
 *
 * ⚠ 아이콘 색은 글자색(`text-*`)이 아니라 **`stroke-*`**로 싣는다 — 종 드롭다운의 `DropdownMenuItem`(ui 생성물)이
 * 포커스된 줄의 모든 자식 글자색을 덮어(`focus:**:text-accent-foreground`) 글자색으로 칠한 아이콘은 마우스를 올리면 검게 바뀐다.
 * 중립 원이 회색 채움이 아니라 테두리인 것도 같은 이유다(포커스된 줄의 회색 바탕·자동 댓글의 회색 띠 위에서도 보인다).
 */
export type EventTone = 'attention' | 'done' | 'danger' | 'neutral'

/** 사건 하나의 그림 — 무슨 일(아이콘) + 나에게 어떤 일(톤) */
export type EventVisual = { icon: ElementType; tone: EventTone }

export const EVENT_TONE: Record<EventTone, { circle: string; icon: string }> = {
    attention: { circle: 'bg-spot/10', icon: 'stroke-spot' },
    done: { circle: 'bg-win/10', icon: 'stroke-win' },
    danger: { circle: 'bg-destructive/10', icon: 'stroke-destructive' },
    neutral: { circle: 'border border-border', icon: 'stroke-foreground' },
}

/** 단계표 — `/styleguide`와 문서가 그대로 그린다 */
export const EVENT_TONES: ReadonlyArray<{ tone: EventTone; name: string; use: string }> = [
    { tone: 'attention', name: '주의', use: '내가 볼 일이 생겼다 — 매칭에 초대됨·참가 신청·내일 매칭·정산 시작·정산 완료 취소' },
    { tone: 'done', name: '완료', use: '기다리던 일이 됐다 — 참가 확정·정산 완료' },
    { tone: 'danger', name: '빠짐', use: '없어졌거나 빠졌다 — 신청 거절·내보내짐·매칭 삭제·경기 삭제' },
    { tone: 'neutral', name: '중립', use: '그 밖의 소식 — 새 참가자·나감·매칭 확정·새 댓글·경기 기록·수정' },
]
