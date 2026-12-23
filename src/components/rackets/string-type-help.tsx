import { TYPO } from '@/lib/design/tokens'
import { STRING_DEFAULTS, STRING_HELP_NOTE, STRING_TYPE_HELP, STRING_TYPE_LABEL } from '@/lib/rackets/string-health'
import { cn } from '@/lib/utils'

/**
 * 「스트링 종류 알아보기」 — 종류 칸 아래에서 접고 펴는 도움말(`<details>` — 가이드의 자주 묻는 질문과 같은 방식).
 * 풍선 도움말로 만들지 않는다: 뜻을 `title`에 싣지 않고 팝업은 셋뿐이다(`docs/design-system.md`). PC · 휴대폰에서 같은 손짓으로 열린다.
 */
export function StringTypeHelp() {
    return (
        <details className="rounded-md border border-border">
            <summary className={cn(TYPO.body2, 'flex min-h-11 cursor-pointer items-center px-3 text-primary')}>스트링 종류 알아보기</summary>
            <dl className="space-y-3 border-t border-border px-3 py-3">
                {STRING_TYPE_HELP.map((help) => (
                    <div key={help.type} className="space-y-0.5">
                        <dt className={TYPO.body2Strong}>
                            {STRING_TYPE_LABEL[help.type]}
                            <span className={cn(TYPO.caption, 'ml-2 tabular-nums')}>권장 {STRING_DEFAULTS[help.type].games}게임 · {STRING_DEFAULTS[help.type].days}일</span>
                        </dt>
                        <dd className={cn(TYPO.body2Muted, 'break-keep')}>{help.body}</dd>
                    </div>
                ))}
                <p className={cn(TYPO.caption, 'break-keep')}>{STRING_HELP_NOTE}</p>
            </dl>
        </details>
    )
}
