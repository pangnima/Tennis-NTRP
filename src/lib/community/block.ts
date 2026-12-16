import { withHonorific } from '@/lib/profile/nickname'

/**
 * 차단(0125)의 화면 글자 — [차단] 버튼(프로필·쪽지 화면)과 이름 메뉴의 「차단하기」가 같은 문구로 묻는다.
 * 차단의 범위는 **게시판과 쪽지**다(매칭 참가·매칭룸 댓글은 그대로). 상대에게 알리지 않는다.
 */
export function blockConfirm(name: string): { title: string; description: string; confirmLabel: string } {
    return {
        title: `${withHonorific(name)}을 차단할까요?`,
        description: '서로의 글과 댓글이 보이지 않고 쪽지를 주고받을 수 없습니다. 매칭에서는 그대로 만납니다. 상대에게 알리지 않으며, 내 정보에서 언제든 풀 수 있습니다.',
        confirmLabel: '차단',
    }
}

/** 메뉴에서 차단한 뒤의 토스트 — 그 사람의 글·댓글이 말없이 사라지므로 한 번 알린다 */
export const BLOCKED_TOAST = '차단했습니다'
export const UNBLOCKED_TOAST = '차단을 풀었습니다'
