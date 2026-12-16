import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 열 수 없는 초대 링크(12-16) — 없는 토큰·끝난 지 오래된 매칭(종료 7일 뒤 닫힌다).
 * 예전에는 로그인한 사람에게는 이 화면이 없어 `/matches?error=invite` 한 줄로 떨어졌다(무슨 링크였는지, 어디로 가야 하는지 알 수 없었다).
 * 지금은 **링크가 열리지 않은 이유**를 여기서 말하고, 갈 곳 둘(매칭 리스트 · 홈 / 비로그인이면 로그인 · 사용 가이드)을 준다.
 * 매칭 종료 7일 뒤에는 DB가 토큰을 닫으므로 「만료」도 이 화면이다 — 주소는 맞는데 열리지 않는 경우가 대부분이다.
 */
export function InviteUnavailable({ loggedIn }: { loggedIn: boolean }) {
    return (
        <>
            {/* 화면의 제목(h1) — `EmptyState`의 제목은 문단이라 이 화면에 h1이 없다는 검사(axe `page-has-heading-one`)에 걸렸다 */}
            <h1 className={cn(TYPO.h1, 'sr-only')}>초대 링크를 열 수 없습니다</h1>
            <EmptyState
                size="md"
                title="초대 링크를 열 수 없습니다"
                description="주소가 잘못됐거나, 매칭이 끝난 지 오래되어 닫힌 링크입니다. 호스트에게 링크를 다시 받아 주세요."
                actions={loggedIn ? (
                    <>
                        <ActionButton href="/matches" variant="solid" size="md">매칭 리스트로</ActionButton>
                        <ActionButton href="/home" size="md">홈으로</ActionButton>
                    </>
                ) : (
                    <>
                        <ActionButton href="/login" variant="solid" size="md">로그인</ActionButton>
                        <ActionButton href="/guide" size="md">사용 가이드</ActionButton>
                    </>
                )}
            />
        </>
    )
}
