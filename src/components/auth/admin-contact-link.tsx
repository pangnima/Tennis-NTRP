import { authButtonClass } from '@/components/auth/auth-button-class'
import { ADMIN_CONTACT_EMAIL } from '@/lib/auth/auth-mail-mode'

/**
 * 운영자 문의 — 메일 버튼 + **고를 수 있는 주소 글자**. PC에 메일 앱이 없으면 `mailto:`는 아무 일도 하지 않으므로
 * 주소를 눈으로 읽고 복사할 수 있어야 한다. 비밀번호 찾기 안내와 아이디 찾기 결과가 함께 쓴다.
 * 주소가 없으면(`ADMIN_CONTACT_EMAIL = null`) 그리지 않는다.
 */
export function AdminContactLink({ subject, variant = 'accent' }: { subject: string; variant?: 'accent' | 'outline' }) {
    if (!ADMIN_CONTACT_EMAIL) return null
    return (
        <div className="space-y-1.5">
            <a href={`mailto:${ADMIN_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`} className={authButtonClass(variant)}>
                운영자에게 메일 보내기
            </a>
            <p className="text-center text-caption text-muted-foreground">
                문의 주소 <span className="select-all text-foreground">{ADMIN_CONTACT_EMAIL}</span>
            </p>
        </div>
    )
}
