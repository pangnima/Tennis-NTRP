import { ActionButton } from '@/components/common/action-button'
import { fieldClass } from '@/components/common/field-class'
import { NativeSelect } from '@/components/common/native-select'
import { CLUBS_PATH } from '@/lib/clubs/club'
import { CLUB_REGIONS, type ClubRegion } from '@/lib/clubs/regions'
import { POST_QUERY_MAX } from '@/lib/community/post'

/**
 * 클럽 찾기의 거르기 — 주소가 상태다(`?tab=find&q=…&region=…`). 자바스크립트 없이 도는 GET 폼이라 탭은 숨은 칸으로 함께 보낸다.
 * 지역은 17곳이라 토글이 아니라 셀렉트다(첫 칸 「지역 전체」가 축 이름). 탭 줄의 오른쪽 자리(`LinkTabs`의 `trailing`)에 선다.
 */
export function ClubSearchForm({ q, region }: { q: string; region: ClubRegion | null }) {
    return (
        <form action={CLUBS_PATH} role="search" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="tab" value="find" />
            <label htmlFor="club-search-region" className="sr-only">지역</label>
            <NativeSelect id="club-search-region" name="region" defaultValue={region ?? ''} size="md" wrapClassName="w-28">
                <option value="">지역 전체</option>
                {CLUB_REGIONS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </NativeSelect>
            <label htmlFor="club-search" className="sr-only">클럽 이름 검색</label>
            <input
                id="club-search" name="q" type="search" defaultValue={q} maxLength={POST_QUERY_MAX} placeholder="클럽 이름"
                className={fieldClass({ size: 'md', className: 'w-36 sm:w-48' })}
            />
            <ActionButton type="submit" size="md" variant="outline">검색</ActionButton>
        </form>
    )
}
