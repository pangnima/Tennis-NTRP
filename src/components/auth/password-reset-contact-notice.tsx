import Link from 'next/link'
import { AdminContactLink } from '@/components/auth/admin-contact-link'
import { authButtonClass } from '@/components/auth/auth-button-class'

/**
 * 메일 재설정이 꺼져 있는 동안(`AUTH_MAIL_ENABLED = false`) `/forgot-password`가 보이는 안내.
 * 운영자가 임시 비밀번호로 초기화해 주는 절차다. **임시 비밀번호는 가입할 때 적은 이메일로만 보낸다**(12-01) —
 * 본인 확인이 "가입 이메일의 주인"이다. 전에는 「아이디와 이름을 알려 주세요」뿐이라, 남의 아이디·이름을 아는 사람이
 * 요청해도 가를 방법이 없었다. 운영 절차는 `docs/setup-and-release.md`에 적어 둔다.
 */
export function PasswordResetContactNotice() {
    return (
        <div className="rounded-md border border-border bg-muted/40 px-4 py-5 space-y-4 text-body text-foreground">
            <p className="break-keep">
                지금은 이메일로 비밀번호를 재설정하는 기능을 준비 중입니다.
                <span className="font-semibold text-foreground"> 운영자에게 아이디를 알려 주시면</span>{' '}
                가입할 때 적은 이메일로 임시 비밀번호를 보내드립니다.
            </p>
            <ul className="list-disc pl-5 text-body2 text-muted-foreground space-y-1 break-keep">
                <li>임시 비밀번호는 <span className="text-foreground">가입할 때 적은 이메일</span>로만 보냅니다. 다른 주소로는 보내지 않습니다.</li>
                <li>임시 비밀번호로 로그인한 뒤 내 정보 수정에서 비밀번호를 바꿔 주세요.</li>
            </ul>
            <AdminContactLink subject="[BASELINE] 비밀번호 초기화 요청" />
            <Link href="/find-id" className={authButtonClass('outline')}>
                아이디가 기억나지 않으면 아이디 찾기
            </Link>
        </div>
    )
}
