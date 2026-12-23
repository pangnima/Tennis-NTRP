'use client'

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react'

import { downscaleImage } from '@/lib/image/downscale-image'
import { avatarFileError, AVATAR_MAX_EDGE } from '@/lib/profile/avatar-limits'

type Options = {
    inputRef: RefObject<HTMLInputElement | null>
    /** 부모의 제출 잠금용 — `onTakenChange` 관용구(true = 막을 것이 있다: 오류가 있거나 사진을 줄이는 중) */
    onErrorChange?: (hasError: boolean) => void
}

/**
 * 아바타 파일 입력의 공통 흐름 — 가입·온보딩(`AvatarUploadField`)과 설정(`ProfileAvatarField`)이 함께 쓴다.
 *
 * 고르는 순간: 크기·MIME 검사 → 브라우저에서 축소 → 보내는 크기 검사 → **input의 파일을 축소본으로
 * 교체**(`DataTransfer`) → 미리보기. 폼은 그 input을 그대로 제출하므로 서버 액션은 작은 파일만 받는다.
 * 실패하면 input을 비우고 사유를 `error`로 든다 — 부모는 `onErrorChange`로 제출을 잠근다.
 */
export function useAvatarFile({ inputRef, onErrorChange }: Options) {
    const [preview, setPreview] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)

    /** 지금 고른(줄인) 파일 — 폼이 리셋돼 칸이 비면 다시 넣는다 */
    const kept = useRef<File | null>(null)

    // 줄이는 동안에도 잠근다 — 그 사이에 내면 줄이기 전의 큰 원본이 실려 간다(12-24)
    useEffect(() => {
        onErrorChange?.(Boolean(error) || busy)
    }, [error, busy, onErrorChange])

    // 미리보기 주소는 바꿀 때 · 떠날 때 놓아준다 — 놓지 않으면 사진을 바꿀 때마다 메모리에 남는다
    useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

    /**
     * **서버가 폼을 거절한 뒤에도 고른 사진이 남게 한다.** React 19는 form action이 끝나면 폼을 리셋해 파일 칸이 빈다 —
     * 미리보기(state)는 내 사진인데 칸은 비어, 고쳐서 다시 내면 **기본 이미지로 가입됐다**(12-24 점검). 리셋 직후에 다시 넣는다.
     */
    useEffect(() => {
        const form = inputRef.current?.form
        if (!form) return
        const restore = () => {
            window.setTimeout(() => {
                const input = inputRef.current
                if (!input || !kept.current || (input.files?.length ?? 0) > 0) return
                const dt = new DataTransfer()
                dt.items.add(kept.current)
                input.files = dt.files
            }, 0)
        }
        form.addEventListener('reset', restore)
        return () => form.removeEventListener('reset', restore)
    }, [inputRef])

    const clear = useCallback(() => {
        kept.current = null
        setPreview(null)
        setError(null)
        if (inputRef.current) inputRef.current.value = ''
    }, [inputRef])

    async function handleFileChange(e: ChangeEvent<HTMLInputElement>): Promise<boolean> {
        const input = e.target
        const picked = input.files?.[0]
        if (!picked) return false

        const pickError = avatarFileError(picked, 'pick')
        if (pickError) {
            input.value = ''
            kept.current = null
            setPreview(null)
            setError(pickError)
            return false
        }

        setBusy(true)
        const small = await downscaleImage(picked, AVATAR_MAX_EDGE, { type: 'image/webp', quality: 0.85 })
        setBusy(false)

        const uploadError = avatarFileError(small, 'upload')
        if (uploadError) {
            input.value = ''
            kept.current = null
            setPreview(null)
            setError(uploadError)
            return false
        }

        if (small !== picked) {
            const dt = new DataTransfer()
            dt.items.add(small)
            input.files = dt.files
        }
        kept.current = small
        setError(null)
        setPreview(URL.createObjectURL(small))
        return true
    }

    return { preview, error, busy, handleFileChange, clear }
}
