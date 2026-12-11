import { splitGuideText } from '@/lib/guide/content'

/**
 * 가이드 문장 — `[참가 신청]`처럼 대괄호로 적은 버튼·칸 이름을 **굵은 글자**로 그린다(12-11 — 테두리 상자는 뒤에 붙는
 * 조사를 떼어 놓아 문장이 끊겨 읽혔다). 화면에서 찾을 글자와 같은 글자라 대괄호는 떼고, 색은 싣지 않는다
 * (버튼의 색은 화면마다 다르고, 색 글자는 링크로 읽힌다).
 */
export function GuideText({ text }: { text: string }) {
    return (
        <>
            {splitGuideText(text).map((part, i) =>
                part.ui ? (
                    <strong key={i} className="font-bold text-foreground">
                        {part.text}
                    </strong>
                ) : (
                    part.text
                ),
            )}
        </>
    )
}
