'use client'

import { ActionButton } from '@/components/common/action-button'
import { TYPO } from '@/lib/design/tokens'

type Props = {
    error: Error & { digest?: string }
    reset: () => void
}

/**
 * `(main)` 공통 오류 경계 — 자기 `error.tsx`가 없는 페이지들의 백스톱.
 *
 * 이것이 없으면 내 정보·매칭 리스트·매칭 상세·경기 결과 등의 예외가
 * `app/global-error.tsx`까지 올라간다. 그쪽은 **자체 `<html>`을 그려 루트 레이아웃을 통째로 대체**해
 * 헤더·사이드바가 사라진다(Week 56에 실제로 그렇게 죽었다).
 * 여기서 잡으면 레이아웃이 살아 있어 사용자가 다른 화면으로 걸어 나갈 수 있다.
 *
 * **오류의 원문(`error.message`)은 그리지 않는다**(12-27) — 운영에서 서버 오류의 글자는 Next가 이미 가리고, 브라우저에서 난
 * 오류는 영문 코드 조각이라 읽는 사람에게 뜻이 없다(내부 이름이 화면에 실릴 뿐이다). 다음에 할 일을 말하고, 문의할 때 댈
 * 「오류 코드」(`digest` — 서버 로그와 짝)만 있을 때 보인다.
 *
 * 하위에 더 가까운 경계(`profile/[userId]`)가 있으면 그쪽이 먼저 잡는다. 이 파일은 그 경계가
 * **스스로 렌더하다 터졌을 때**의 뒷자리이기도 하다.
 *
 * ⚠ **`(main)/layout.tsx`가 던지면 여기서 못 잡는다** — 레이아웃 에러는 형제가 아니라 상위 경계로
 * 간다. 그 레이아웃은 `getUser` + users select + 알림 inbox를 돌리므로 여전히 global-error 소관.
 */
export function MainError({ error, reset }: Props) {
    // (main)/layout.tsx의 <main>이 이미 패딩·스크롤을 두르므로 컨테이너를 다시 두지 않는다
    return (
        <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <p className="text-display font-extrabold text-destructive">오류</p>
            <h1 className="text-h2 font-bold">화면을 불러오지 못했습니다</h1>
            <p className="text-body2 text-muted-foreground break-keep">잠시 후 다시 시도해 주세요.</p>
            {error.digest && <p className={TYPO.caption}>오류 코드 {error.digest}</p>}
            <div className="flex gap-3 mt-2">
                <ActionButton variant="solid" size="md" onClick={reset}>
                    다시 시도
                </ActionButton>
                <ActionButton href="/matches" size="md">매칭 리스트</ActionButton>
            </div>
        </div>
    )
}

export default MainError
