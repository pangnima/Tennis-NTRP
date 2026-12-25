import { SlimFrame } from '@/components/common/slim-frame'

/** 친구 초대 링크의 얇은 틀(`SlimFrame`) — `(main)` 밖에 둔다(프로필 완성 게이트가 돌아올 곳을 잃지 않게). 로그인한 회원만 연다 */
export default function FriendJoinLayout({ children }: { children: React.ReactNode }) {
    return <SlimFrame>{children}</SlimFrame>
}
