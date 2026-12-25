import { UserAvatar } from '@/components/common/user-avatar'

type Props = {
    clubId: string | null
    name: string
    /** 로고의 공개 주소(0159) — 없으면 이름 첫 글자 */
    logoUrl?: string | null
    size?: 'md' | 'lg' | 'xl'
}

/**
 * 클럽의 얼굴 — 클럽장이 올린 로고(0159), 없으면 이름 첫 글자다. 같은 클럽은 어디서나 같은 색이다(`avatarColorClass`).
 * 그림은 늘 이름 옆에 서므로 대체 글자를 비운다(이름을 두 번 읽지 않게).
 */
export function ClubAvatar({ clubId, name, logoUrl, size = 'md' }: Props) {
    return <UserAvatar name={name} userId={clubId} image={logoUrl} alt="" size={size} />
}

/** 화면 머리의 「로고 + 이름」 — 클럽 화면과 초대 카드가 같은 모양으로 말한다. 긴 이름은 로고 옆에서 줄을 바꾼다 */
export function ClubTitle({ clubId, name, logoUrl }: Omit<Props, 'size'>) {
    return (
        <span className="flex min-w-0 items-center gap-3">
            <ClubAvatar clubId={clubId} name={name} logoUrl={logoUrl} size="lg" />
            <span className="min-w-0">{name}</span>
        </span>
    )
}
