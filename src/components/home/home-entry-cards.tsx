import { CalendarPlus, PlusCircle } from 'lucide-react'

import { HomeEntryCard } from '@/components/home/home-entry-card'
import { MATCH_NEW_PATH, NAV_LABEL, RECORD_PATH } from '@/lib/nav-items'

/** 홈의 진입 카드 둘(게임 기록하기 · 매칭 만들기) — 본문과 본문이 도착하기 전의 자리(`HomeBodySkeleton`)가 같은 것을 그린다 */
export function HomeEntryCards() {
    return (
        <div className="grid grid-cols-2 gap-3">
            <HomeEntryCard href={RECORD_PATH} icon={PlusCircle} tone="record" title={NAV_LABEL.record} description="이미 친 경기의 스코어를 적습니다" short="친 점수 바로 입력" />
            <HomeEntryCard href={MATCH_NEW_PATH} icon={CalendarPlus} tone="match" title={NAV_LABEL.newMatch} description="일정을 잡고 함께 칠 사람을 모읍니다" short="코트·인원 모집" />
        </div>
    )
}
