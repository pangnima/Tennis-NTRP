import { SlimFrame } from '@/components/common/slim-frame'

/** 클럽 초대 링크의 얇은 틀(`SlimFrame`) — `(main)` 밖에 둔다. 비로그인에게도 열린다(`lib/auth/protected-paths.ts`의 예외) */
export default function ClubJoinLayout({ children }: { children: React.ReactNode }) {
    return <SlimFrame>{children}</SlimFrame>
}
