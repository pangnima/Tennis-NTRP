import { FIELD_LABEL as labelCls, FIELD_READONLY as readonlyFieldCls } from '@/components/common/field-class'
import { EmailChangeButton } from '@/components/profile/email-change-button'
import { AUTH_MAIL_ENABLED } from '@/lib/auth/auth-mail-mode'
import { isPlaceholderEmail } from '@/lib/auth/email'
import { CARD_BASE, TYPO } from '@/lib/design/tokens'
import { cn } from '@/lib/utils'

type Props = {
    /** null = 아이디 없는 계정(소셜 가입) — 줄을 그리지 않는다 */
    loginId: string | null
    email: string | null
    /** 비밀번호로 로그인하는 계정인가 — 소셜 계정의 이메일은 그쪽 것이라 여기서 바꾸지 않는다 */
    hasPassword: boolean
    /** '구글' 같은 문장용 이름(소셜 계정일 때) */
    providerLabel: string | null
}

/**
 * 내 정보의 「로그인 정보」 카드(11-30) — 아이디(변경 불가) · 이메일(아이디·비밀번호 찾기 채널, 본인에게만 보인다).
 * 가입 때 이메일을 확인하지 않으므로, 여기서 자기 주소를 눈으로 확인한다. 바꾸기는 확인 메일을 거치므로
 * 메일을 보낼 수 있을 때만 버튼이 선다(`AUTH_MAIL_ENABLED`) — 그 전에는 운영자 문의를 말한다.
 */
export function AccountLoginCard({ loginId, email, hasPassword, providerLabel }: Props) {
    const canChange = hasPassword && AUTH_MAIL_ENABLED
    // provider가 이메일을 주지 않은 계정(카카오) — 자리 채움 주소를 진짜처럼 보이지 않는다
    const noEmail = !email || isPlaceholderEmail(email)
    const hint = !hasPassword
        ? noEmail ? `${providerLabel ?? '소셜'} 계정으로 로그인합니다. 받은 이메일이 없습니다.` : `${providerLabel ?? '소셜'} 계정의 이메일입니다.`
        : canChange
            ? '아이디·비밀번호 찾기 메일을 받는 주소입니다.'
            : '아이디·비밀번호 찾기에 쓰는 주소입니다. 주소가 틀렸으면 운영자에게 문의해 주세요.'

    return (
        <div className={cn(CARD_BASE, 'p-5 sm:p-6 space-y-4')}>
            <div>
                <h2 className={TYPO.h4}>로그인 정보</h2>
                <p className={cn(TYPO.caption, 'mt-1 break-keep')}>다른 회원에게는 보이지 않습니다.</p>
            </div>

            {loginId && (
                <div>
                    <p className={cn(labelCls, 'flex items-center gap-1.5')}>
                        아이디 <span className="font-normal">(변경 불가)</span>
                    </p>
                    <div className={readonlyFieldCls}>{loginId}</div>
                </div>
            )}

            <div>
                <p className={labelCls}>이메일</p>
                <div className="flex items-center gap-2">
                    <div className={cn(readonlyFieldCls, 'min-w-0 flex-1 truncate')}>{noEmail ? '이메일 없음' : email}</div>
                    {canChange && <EmailChangeButton />}
                </div>
                <p className={cn(TYPO.caption, 'mt-1.5 break-keep')}>{hint}</p>
            </div>
        </div>
    )
}
