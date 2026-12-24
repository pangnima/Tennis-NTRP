import { UserAvatar } from '@/components/common/user-avatar'

/** 클럽의 얼굴 — 이름 첫 글자다(로고는 2차). 같은 클럽은 어디서나 같은 색이다(`avatarColorClass`) */
export function ClubAvatar({ clubId, name, size = 'md' }: { clubId: string | null; name: string; size?: 'md' | 'lg' | 'xl' }) {
    return <UserAvatar name={name} userId={clubId} size={size} />
}
