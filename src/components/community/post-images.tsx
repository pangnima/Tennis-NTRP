import Image from 'next/image'

import type { PostImage } from '@/lib/community/post-images'

/**
 * 글에 붙은 사진(0142) — 본문 아래에 본문 폭으로 세로로 쌓는다. 큰 보기 팝업은 없다(오너 결정 12-24 — 팝업은 셋뿐):
 * 누르면 그 사진이 새 탭으로 열린다. 주소는 서버가 만든 서명 주소(1시간)라 `next/image`의 최적화를 거치지 않는다.
 * 너비·높이 숫자는 자리만 잡는 값이고 실제 비율은 사진이 정한다(`h-auto`).
 */
export function PostImages({ images }: { images: PostImage[] }) {
    if (images.length === 0) return null
    return (
        <ul aria-label="붙인 사진" className="space-y-3">
            {images.map((image, i) => (
                <li key={image.path}>
                    <a href={image.url} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg border border-border bg-muted">
                        <Image
                            src={image.url} alt={`글에 붙인 사진 ${i + 1}/${images.length} — 누르면 새 탭에서 크게 봅니다`}
                            width={1280} height={960} unoptimized loading="lazy" className="h-auto max-h-[80vh] w-full object-contain"
                        />
                    </a>
                </li>
            ))}
        </ul>
    )
}
