/**
 * 클럽의 지역(0151) — 시 · 도 17개 가운데 하나를 고른다. 자유 글자로 받으면 「서울 · 서울시 · 서울특별시」가 갈려 거르기가 안 된다.
 * 키는 DB `clubs.region` CHECK의 거울이다(`regions.test.ts`가 마이그레이션 글자와 대조한다) — 고치면 둘 다 고친다.
 */
export const CLUB_REGIONS = [
    { key: 'seoul', label: '서울' }, { key: 'busan', label: '부산' }, { key: 'daegu', label: '대구' },
    { key: 'incheon', label: '인천' }, { key: 'gwangju', label: '광주' }, { key: 'daejeon', label: '대전' },
    { key: 'ulsan', label: '울산' }, { key: 'sejong', label: '세종' }, { key: 'gyeonggi', label: '경기' },
    { key: 'gangwon', label: '강원' }, { key: 'chungbuk', label: '충북' }, { key: 'chungnam', label: '충남' },
    { key: 'jeonbuk', label: '전북' }, { key: 'jeonnam', label: '전남' }, { key: 'gyeongbuk', label: '경북' },
    { key: 'gyeongnam', label: '경남' }, { key: 'jeju', label: '제주' },
] as const

export type ClubRegion = (typeof CLUB_REGIONS)[number]['key']

export function isClubRegion(raw: unknown): raw is ClubRegion {
    return CLUB_REGIONS.some((r) => r.key === raw)
}

/** 주소의 `?region=` — 모르는 값은 「지역 전체」(null) */
export function parseClubRegion(raw: string | string[] | undefined | null): ClubRegion | null {
    return isClubRegion(raw) ? raw : null
}

/** 화면의 지역 이름 — 모르는 키(배포 순서가 어긋난 순간)는 빈 글자 */
export function clubRegionLabel(region: string | null | undefined): string {
    return CLUB_REGIONS.find((r) => r.key === region)?.label ?? ''
}
