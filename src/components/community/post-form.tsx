'use client'

import { reachable, UNREACHABLE_MESSAGE } from '@/lib/feedback/reachable'
import type { ActionResult } from '@/lib/actions/result'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useNavigate } from '@/components/common/navigation-feedback'

import { Field } from '@/components/common/field'
import { fieldClass, fieldMessageClass } from '@/components/common/field-class'
import { FormActions } from '@/components/common/form-actions'
import { FormError } from '@/components/common/form-error'
import { FormSectionCard } from '@/components/common/form-section-card'
import { TextField } from '@/components/common/text-field'
import { PostAccessToggle, PostPasswordField } from '@/components/community/post-access-field'
import { PostCategoryField } from '@/components/community/post-category-field'
import { PostImagePicker } from '@/components/community/post-image-picker'
import { PostMatchField, type PostMatchOption } from '@/components/community/post-match-field'
import { usePostImages } from '@/components/community/use-post-images'
import { useRequestKey } from '@/components/common/use-request-key'
import { createPostAction, updatePostAction } from '@/lib/actions/community'
import { clubHref } from '@/lib/clubs/club'
import { canLinkMatch, postCategoryHint, type PostCategory } from '@/lib/community/categories'
import { POST_BODY_MAX, POST_TITLE_MAX, validatePost, type PostClub, type PostInput } from '@/lib/community/post'
import type { PostImage } from '@/lib/community/post-images'

/** 말머리 │ 제목 — 390px에서도 한 줄(말머리 칸은 두 글자로 줄어든다) */
const TOP_ROW = 'grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[8.5rem_minmax(0,1fr)]'
/** 공개 범위 │ 매칭 붙이기 — 공개 범위는 늘 왼쪽(말머리를 바꿔도 자리가 안 움직인다), 좁으면 위아래 */
const SETTING_ROW = 'grid gap-x-3 gap-y-5 sm:grid-cols-2'

type Props = {
    /** 고를 수 있는 말머리 — 공지는 관리자에게만 온다 */
    categories: PostCategory[]
    matchOptions: PostMatchOption[]
    initial: PostInput
    /** 있으면 수정 화면 — wasSecret = 지금 비밀글(비밀번호는 바꿀 때만) */
    edit?: { postId: string; wasSecret: boolean }
    /** 사진을 올릴 폴더의 주인(나) · 이미 붙어 있는 사진(수정) */
    viewerId: string
    images?: PostImage[]
    /** 클럽 글(0153) — 말머리는 「일반 │ 공지」, 공개 범위 · 매칭 붙이기가 없다. 취소하면 그 클럽의 글 탭으로 */
    club?: PostClub
}

/**
 * 글쓰기·글 고치기 — **카드 한 장**. 글 설정은 위(말머리 │ 제목 한 줄 → 공개 범위 │ 매칭 붙이기 한 줄), 그 아래 내용,
 * 그 아래 사진(3장까지, 0142), **비밀번호만 맨 아래**(비밀글일 때)에서 받는다. 공지 · 클럽 글은 공개 범위·매칭이 없다.
 * 칸은 전부 controlled라 서버 오류 뒤에도 적은 글이 남는다. 저장하면 그 글로 간다.
 */
export function PostForm({ categories, matchOptions, initial, edit, viewerId, images = [], club }: Props) {
    const router = useRouter()
    const navigate = useNavigate()
    const [values, setValues] = useState<PostInput>(initial)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const photos = usePostImages(viewerId, images)
    const set = (patch: Partial<PostInput>) => { setValues((prev) => ({ ...prev, ...patch })); setError(null) }

    const inClub = club != null
    // 공지와 클럽 글은 글 설정(공개 범위 · 매칭 붙이기)이 없다
    const plain = inClub || values.category === 'notice'
    const linkable = !plain && canLinkMatch(values.category)
    const showPassword = values.secret && !plain
    const home = club ? clubHref(club.id, 'posts') : '/community'
    const back = edit ? `/community/${edit.postId}` : home

    const once = useRequestKey()

    function submit() {
        // 말머리를 바꿔 붙일 수 없게 된 매칭·비밀글은 보내지 않는다
        const input: PostInput = { ...values, matchId: linkable ? values.matchId : null, secret: !plain && values.secret }
        const invalid = validatePost(input, edit?.wasSecret)
        if (invalid) return setError(invalid)
        startTransition(async () => {
            // 사진은 지금 올린다(0142) — 저장이 거절되면 이번에 올린 파일을 지운다
            const committed = await photos.commit()
            if (committed.error !== undefined) return setError(committed.error)
            const result = await reachable<ActionResult & { postId?: string }>(() => (edit
                // 사진을 건드리지 않은 수정은 사진을 보내지 않는다(null = 그대로, 12-24) — 수정 화면이 서명 주소를 못 받아
                // 사진이 비어 보인 채 글자만 고쳐 저장하면 「남길 사진 없음」으로 가 글의 사진이 파일째 지워졌다
                ? updatePostAction(edit.postId, input, edit.wasSecret, photos.touched ? committed.paths : null)
                : createPostAction(input, committed.paths, once.keyFor(JSON.stringify([input, club?.id])), club?.id)))
            once.settle(result.error)
            if (result.error) {
                // 응답만 끊긴 것이면 서버는 저장을 끝냈을 수 있다 — 그때 파일을 지우면 글에는 경로만 남고 사진이 빠진다. 거절이 확실할 때만 지운다
                if (result.error !== UNREACHABLE_MESSAGE) await photos.discard(committed.uploaded)
                return setError(result.error)
            }
            const id = edit?.postId ?? ('postId' in result ? result.postId : undefined)
            // 액션이 지금 화면을 다시 그린다(`refresh()`) — 클라이언트의 한 번 더는 겹친다(12-17 3단계)
            router.push(id ? `/community/${id}` : home)
        })
    }

    return (
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
            <FormSectionCard title="글" contentClassName="space-y-5">
                <div>
                    {/* 두 칸의 높이가 어긋나지 않게 안내는 칸 아래가 아니라 줄 아래 한 줄로 */}
                    <div className={TOP_ROW}>
                        <PostCategoryField categories={categories} value={values.category} onChange={(category) => set({ category })} inClub={inClub} />
                        <TextField
                            id="post-title" label="제목 *" value={values.title} maxLength={POST_TITLE_MAX}
                            onChange={(e) => set({ title: e.target.value })} placeholder={`${POST_TITLE_MAX}자까지`}
                        />
                    </div>
                    <p className={fieldMessageClass()}>{postCategoryHint(values.category, inClub)}</p>
                </div>
                {!plain && (
                    <div className={SETTING_ROW}>
                        <PostAccessToggle secret={values.secret} onChange={(secret) => set({ secret })} />
                        {linkable && <PostMatchField options={matchOptions} value={values.matchId} onChange={(matchId) => set({ matchId })} />}
                    </div>
                )}
                <Field id="post-body" label="내용" required message={`${values.body.trim().length.toLocaleString('ko-KR')} / ${POST_BODY_MAX.toLocaleString('ko-KR')}자`}>
                    <textarea
                        id="post-body" rows={10} value={values.body} maxLength={POST_BODY_MAX + 200}
                        onChange={(e) => set({ body: e.target.value })} className={fieldClass({ multiline: true })}
                    />
                </Field>
                <PostImagePicker images={photos.images} error={photos.error} busy={photos.busy} onAdd={photos.add} onRemove={photos.remove} />
                {showPassword && <PostPasswordField value={values.password} onChange={(password) => set({ password })} optional={edit?.wasSecret} />}
            </FormSectionCard>

            <FormError>{error}</FormError>
            <FormActions
                submitLabel={edit ? '저장' : '올리기'} pendingLabel={edit ? '저장하는 중...' : '올리는 중...'}
                onCancel={() => navigate(back)} isPending={isPending}
                // 사진을 줄이는 중에 올리면 그 사진이 빠진 채 올라간다 — 끝날 때까지 잠근다
                disabled={photos.busy}
            />
        </form>
    )
}
