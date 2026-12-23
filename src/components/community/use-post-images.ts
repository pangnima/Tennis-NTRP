'use client'

import { useEffect, useRef, useState } from 'react'

import { imageSlotsLeft, POST_IMAGES_MAX, type PostImage } from '@/lib/community/post-images'
import { preparePostImage, removePostImages, uploadPostImages } from '@/lib/community/post-images-browser'

/** 폼의 사진 한 장 — `file`이 있으면 아직 올리지 않은 새 사진(미리보기는 기기 안의 주소), 없으면 이미 붙어 있던 사진 */
export type PickedImage = { key: string; url: string; path?: string; file?: File }

/**
 * 글쓰기 폼의 사진 상태(0142) — 고르면 브라우저에서 줄여 미리보기만 세우고, **올리기는 [올리기]를 누를 때** 한다
 * (쓰다 만 글의 버려진 파일을 줄인다). `commit`이 새 사진을 올리고 남길 경로 전부를 돌려준다.
 */
export function usePostImages(userId: string, initial: PostImage[]) {
    const [images, setImages] = useState<PickedImage[]>(() => initial.map((i) => ({ key: i.path, url: i.url, path: i.path })))
    const [error, setError] = useState<string | null>(null)
    const [busy, setBusy] = useState(false)
    // 사진을 건드렸나 — 안 건드린 수정은 사진을 보내지 않는다(`touched`)
    const [touched, setTouched] = useState(false)
    // 떠날 때 기기 안 미리보기 주소를 놓아 준다
    const previews = useRef<string[]>([])
    useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), [])

    async function add(files: File[]) {
        setError(null)
        const room = imageSlotsLeft(images.length)
        if (files.length > room) setError(`사진은 ${POST_IMAGES_MAX}장까지 붙일 수 있습니다.`)
        setBusy(true)
        const picked: PickedImage[] = []
        for (const source of files.slice(0, room)) {
            const prepared = await preparePostImage(source)
            if (prepared.error !== undefined) { setError(prepared.error); continue }
            const url = URL.createObjectURL(prepared.file)
            previews.current.push(url)
            picked.push({ key: url, url, file: prepared.file })
        }
        setBusy(false)
        // 줄이는 동안 다른 사진이 더해졌을 수 있다 — 함수형 갱신으로 덧붙이고 다시 3장에서 자른다
        if (picked.length > 0) {
            setTouched(true)
            setImages((prev) => [...prev, ...picked].slice(0, POST_IMAGES_MAX))
        }
    }

    function remove(key: string) {
        setError(null)
        setTouched(true)
        setImages((prev) => prev.filter((i) => i.key !== key))
    }

    /** 새 사진을 올리고 글에 적을 경로 전부(순서 그대로)를 돌려준다. `uploaded` = 이번에 올린 것(저장이 거절되면 `discard`로 지운다) */
    async function commit(): Promise<{ paths: string[]; uploaded: string[]; error?: undefined } | { error: string }> {
        const fresh = images.flatMap((i) => (i.file ? [i.file] : []))
        const result = fresh.length > 0 ? await uploadPostImages(userId, fresh) : { paths: [] }
        if (result.error !== undefined) return { error: result.error }
        const uploaded = [...result.paths]
        const queue = [...result.paths]
        const paths = images.flatMap((i) => (i.path ? [i.path] : i.file ? [queue.shift() ?? ''] : [])).filter(Boolean)
        return { paths, uploaded }
    }

    return { images, error, busy, touched, add, remove, commit, discard: removePostImages }
}
