'use client'

import { useState, useTransition } from 'react'

import { ActionButton } from '@/components/common/action-button'
import { actionButtonClass } from '@/components/common/action-button-class'
import { fieldMessageClass } from '@/components/common/field-class'
import { FormSectionCard } from '@/components/common/form-section-card'
import { ClubAvatar } from '@/components/clubs/club-avatar'
import { setClubLogoAction } from '@/lib/actions/clubs'
import { CLUB_LOGO_ACCEPT, CLUB_LOGO_HINT } from '@/lib/clubs/logo'
import { prepareClubLogo, removeClubLogoFile, uploadClubLogo } from '@/lib/clubs/logo-browser'
import { notify } from '@/lib/feedback/notify'
import { reachable } from '@/lib/feedback/reachable'
import { cn } from '@/lib/utils'

type Props = { clubId: string; name: string; logoUrl: string | null }

/**
 * 클럽 수정 화면의 「로고」 칸(0159) — **클럽장만** 보는 화면에 선다. 고르면 그 자리에서 바뀐다([저장]을 기다리지 않는다 —
 * 아래 폼의 이름 · 소개와는 따로 저장되는 값이다). 그림은 기기에서 가운데를 정사각으로 잘라 줄인 뒤 올린다.
 * 순서: 줄이기 → 이 클럽의 폴더에 올리기 → 클럽에 붙이기(`setClubLogoAction` — 예전 파일은 서버가 지운다).
 * 붙이기가 거절되면 방금 올린 파일을 지운다. 로고가 없으면 어디서나 이름 첫 글자가 선다.
 */
export function ClubLogoField({ clubId, name, logoUrl }: Props) {
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState<'upload' | 'remove' | null>(null)
    const [isPending, startTransition] = useTransition()

    function pick(file: File | undefined) {
        if (!file) return
        setError(null)
        setBusy('upload')
        startTransition(async () => {
            const prepared = await prepareClubLogo(file)
            if (prepared.error !== undefined) return setError(prepared.error)
            const uploaded = await uploadClubLogo(clubId, prepared.file)
            if (uploaded.error !== undefined) return setError(uploaded.error)
            const result = await reachable(() => setClubLogoAction(clubId, uploaded.path))
            if (result.error) {
                await removeClubLogoFile(uploaded.path)
                return setError(result.error)
            }
            notify.success('로고를 바꿨습니다')
        })
    }

    function remove() {
        setError(null)
        setBusy('remove')
        startTransition(async () => {
            const result = await reachable(() => setClubLogoAction(clubId, null))
            if (result.error) return setError(result.error)
            notify.success('로고를 지웠습니다')
        })
    }

    const uploading = isPending && busy === 'upload'
    return (
        <FormSectionCard title="로고" step="선택" contentClassName="space-y-3">
            <div className="flex items-center gap-4">
                <ClubAvatar clubId={clubId} name={name} logoUrl={logoUrl} size="xl" />
                <div className="flex flex-wrap gap-2">
                    <label
                        data-disabled={isPending || undefined}
                        className={cn(
                            actionButtonClass({ size: 'sm' }),
                            'cursor-pointer focus-within:ring-2 focus-within:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50',
                        )}
                    >
                        {uploading ? '올리는 중...' : logoUrl ? '로고 바꾸기' : '로고 고르기'}
                        <input
                            type="file" accept={CLUB_LOGO_ACCEPT} disabled={isPending} className="sr-only"
                            onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }}
                        />
                    </label>
                    {logoUrl && (
                        <ActionButton size="sm" variant="ghost" disabled={isPending} onClick={remove}>
                            {isPending && busy === 'remove' ? '지우는 중...' : '로고 삭제'}
                        </ActionButton>
                    )}
                </div>
            </div>
            {error
                ? <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>
                : <p className={fieldMessageClass()}>{CLUB_LOGO_HINT}</p>}
        </FormSectionCard>
    )
}
