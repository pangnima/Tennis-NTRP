import { GuideFaq } from '@/components/guide/guide-faq'
import { BRACKET_FAQ, BRACKET_MODE_GUIDE } from '@/lib/bracket/about'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

/**
 * 작성기 아래의 **정적 설명** — 방식 넷과 자주 묻는 질문. 서버가 그려 HTML에 실린다: 작성기는 브라우저에서 돌아
 * 검색이 읽을 글자가 없으므로, 「테니스 대진표」를 찾는 사람에게 이 화면이 무엇인지 말하는 글자는 여기다.
 */
export function BracketAbout() {
    return (
        <div className="space-y-6 print:hidden">
            <section aria-labelledby="bracket-modes-title" className={cn(CARD_BASE, 'p-5 lg:p-6')}>
                <h2 id="bracket-modes-title" className={TYPO.h3}>대진 방식 넷</h2>
                <dl className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
                    {BRACKET_MODE_GUIDE.map((item) => (
                        <div key={item.mode}>
                            <dt className={TYPO.bodyStrong}>{item.title}</dt>
                            <dd className={cn(TYPO.body2, 'mt-1 leading-relaxed break-keep')}>{item.body}</dd>
                        </div>
                    ))}
                </dl>
            </section>
            <GuideFaq id="bracket-faq" title="자주 묻는 질문" items={BRACKET_FAQ} />
        </div>
    )
}
