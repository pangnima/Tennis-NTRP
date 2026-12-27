'use client'

import { useFormStatus } from 'react-dom'

import { ActionButton } from '@/components/common/action-button'
import { EmptyState } from '@/components/common/empty-state'
import { PageContainer } from '@/components/common/page-container'
import { reloginAction } from '@/lib/actions/auth'

function ReloginButton() {
    const { pending } = useFormStatus()
    return (
        <ActionButton type="submit" size="md" variant="solid" disabled={pending} aria-busy={pending}>
            {pending ? '이동 중...' : '다시 로그인'}
        </ActionButton>
    )
}

/**
 * 끊긴 세션의 화면(12-27, N-P1-4) — 민감한 화면(쪽지함 · 쪽지 대화 · 내 정보)이 조회 대신 그린다(`getVerifiedViewer`가 null).
 * 비밀번호를 바꿨거나 탈퇴해 이 기기의 로그인이 끊겼는데 토큰은 아직 만료 전인 때다. [다시 로그인]이 이 기기의 쿠키를 지우고
 * 로그인 화면으로 보낸다 — 로그인하면 `next`(보려던 화면)로 돌아온다.
 */
export function SessionEnded({ next }: { next: string }) {
    return (
        <PageContainer>
            <EmptyState
                size="md"
                title="이 기기의 로그인이 끊겼어요"
                description="비밀번호를 바꿨거나 다른 기기에서 로그아웃했을 수 있어요. 다시 로그인하면 이어서 볼 수 있어요."
                actions={<form action={reloginAction.bind(null, next)}><ReloginButton /></form>}
            />
        </PageContainer>
    )
}
