/**
 * 글자를 클립보드에 넣는다 — **넣었으면 true**.
 *
 * `navigator.clipboard`는 앱 안 브라우저(카카오톡 등) · 권한이 막힌 탭 · http 주소에서 거절한다. 그때는 옛 방식
 * (`execCommand('copy')` — 보이지 않는 칸을 골라 복사)으로 한 번 더 해 본다. 둘 다 막히면 false — 부르는 쪽이 말한다
 * (눌러도 아무 일이 없으면 고장으로 보인다, 12-24 점검: 초대 링크 복사가 조용히 실패했다).
 */
export async function copyText(text: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(text)
        return true
    } catch {
        return legacyCopy(text)
    }
}

function legacyCopy(text: string): boolean {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
        return document.execCommand('copy')
    } catch {
        return false
    } finally {
        area.remove()
    }
}

export const COPY_BLOCKED = '복사하지 못했습니다. 브라우저가 복사를 막았을 수 있습니다.'
