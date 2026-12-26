import { TennisBallMark } from '@/components/common/tennis-ball-mark'
import { cn } from '@/lib/utils'

/**
 * 하단 기록 탭의 **볼트 공**(48px, 줄 위로 16px 솟는다 — 면 `brand` · 실밥 `brand-line` 코트 그린, 테마와 무관하게 같은 색) — 누르면 살짝 눌렸다 튀고(`group-active`), 시트가 열려 있는 동안(`open`)
 * -12도 돌아가 있다. 손맛의 표시라 `prefers-reduced-motion`이면 움직이지 않는다.
 *
 * **지금 치는 매칭이 있는 동안(`live`) 공이 「지금 눌러서 기록하세요」 하고 부른다**(12-16 — 겉에서도 바로 알 수 있게):
 * ① 공 **오른쪽 위 라이브 점**(`live` 빨강 · `animate-ping` · `aria-hidden` — 뜻은 공 안의 글자와 버튼 이름이 말한다).
 *    점의 퍼짐은 **계속 돈다**(오너 12-16 — 아래 「앞 절반만」은 공의 튐·파동의 규칙이다)
 * ② 공 **안쪽 가운데 「진행 중」** — 11px 굵은 글자를 실밥 사이에 앉히고 글자(잉크 `brand-foreground`) 뒤를 `bg-brand/90` 알약으로 받쳐
 *    실밥이 글자를 스치지 않게 한다(`whitespace-nowrap`)
 * ③ 공이 **2.8초에 한 번 통통 튄다**(`animate-ball-nudge` 3px · 착지에 살짝 납작해진다) + 같은 순간 **공 둘레로 파동 한 줄**이
 *    번지며 사라진다(`animate-ball-wave` 1.5배 · `border-live/40` — 라이트 테마에서 링이 돌아온 것처럼 보이지 않게 진하기를 눌렀다).
 *    상태 표시가 아니라 **누르라고 손짓하는 모션**이라 한 주기의 앞 절반만 움직이고 나머지는 가만히 있는다(계속 흔들리면 장식으로 읽힌다).
 * 시트가 열려 있는 동안은 유도(튐·파동)를 멈춘다. 공 바깥 강조 링은 걷었다(12-16 오너: 아래 글자와 붙어 어색했다).
 *
 * 튐은 **공 자신의 `transform`** 에 걸어도 손맛이 살아 있다 — Tailwind v4는 `-translate-y-2.5`·`-rotate-12`·
 * `active:scale-90`을 각각 `translate`·`rotate`·`scale` 개별 속성으로 내보내고, `transform`은 그 뒤에 합성되므로
 * 눌림·회전을 덮어쓰지 않는다.
 */
export function RecordTabBall({ live, open }: { live: boolean; open: boolean }) {
    return (
        <span
            className={cn(
                'relative flex size-11 -translate-y-2.5 items-center justify-center rounded-full bg-brand text-brand-line ring-2 ring-card',
                'transition-transform duration-300 ease-out group-active:scale-90 motion-reduce:transition-none',
                live && !open && 'animate-ball-nudge motion-reduce:animate-none',
                open && '-rotate-12',
            )}
        >
            <TennisBallMark className="size-11" />
            {live && !open && (
                <span
                    aria-hidden
                    className="absolute inset-0 animate-ball-wave rounded-full border-2 border-live/40 motion-reduce:hidden"
                />
            )}
            {live && (
                <span className="absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-brand/90 px-0.5 py-0.5 text-micro font-bold whitespace-nowrap text-brand-foreground">
                        진행 중
                    </span>
                </span>
            )}
            {live && (
                <span aria-hidden className="absolute -top-0.5 -right-0.5 flex size-2.5">
                    <span className="absolute inset-0 animate-ping rounded-full bg-live/50 motion-reduce:animate-none" />
                    <span className="relative size-2.5 rounded-full bg-live ring-2 ring-card" />
                </span>
            )}
        </span>
    )
}
