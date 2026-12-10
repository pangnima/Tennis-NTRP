import { splitGuideText } from '@/lib/guide/content'

/**
 * 가이드 문장 — `[참가 신청]`처럼 대괄호로 적은 버튼·칸 이름을 **이름표**로 그린다. 화면에서 찾을 글자와 같은 글자라
 * 대괄호는 떼고, 테두리와 굵기로 본문과 가른다(색은 싣지 않는다 — 버튼의 색은 화면마다 다르다).
 */
export function GuideText({ text }: { text: string }) {
    return (
        <>
            {splitGuideText(text).map((part, i) =>
                part.ui ? (
                    <span key={i} className="mx-0.5 inline-block whitespace-nowrap rounded-sm border border-border bg-secondary px-1.5 font-semibold leading-snug text-foreground">
                        {part.text}
                    </span>
                ) : (
                    part.text
                ),
            )}
        </>
    )
}
