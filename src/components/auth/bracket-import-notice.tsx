import { Notice } from '@/components/common/notice'
import { BRACKET_IMPORT_PATH } from '@/lib/bracket/handoff'

/**
 * 대진표에서 [이 대진표로 매칭 만들기]를 눌러 온 사람에게 — 로그인 · 가입 화면의 한 줄. 왜 로그인 화면이 떴는지, 로그인하면 무엇이 되는지를 말한다.
 * **`next`가 가져오기 주소와 글자 그대로 같을 때만** 선다(`next`는 호출부가 `isSafeNext`로 거른 값이다 — 여기서 주소를 만들지 않는다).
 * 명단은 이 화면으로 오지 않는다 — 브라우저 저장소에 있고, 서버에는 매칭을 만들 때에만 간다.
 */
export function BracketImportNotice({ next }: { next: string | undefined }) {
    if (next !== BRACKET_IMPORT_PATH) return null
    return <Notice variant="inline" tone="primary">로그인하면 지금 짠 명단과 대진을 그대로 매칭으로 가져옵니다.</Notice>
}
