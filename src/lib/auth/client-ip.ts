/**
 * 시도 제한의 주체 — 서버 액션이 요청 헤더에서 접속 IP를 읽어 service_role RPC에 넘긴다(0113).
 *
 * 서버 액션이 Supabase를 부르면 DB가 보는 IP는 Vercel 이그레스라 모두가 한 주체로 묶인다. 그래서 IP는 앱이
 * 읽는다 — Vercel은 `x-real-ip`·`x-forwarded-for`를 실제 접속 IP로 덮어써 위조할 수 없다(앞에 다른 프록시를
 * 두게 되면 다시 본다). 모양이 IP가 아니면 `ip:unknown`으로 모은다(로컬 개발·헤더 없음).
 */

const IP_SHAPE = /^[0-9a-fA-F:.]{2,45}$/

export const UNKNOWN_SUBJECT = 'ip:unknown'

export function throttleSubject(getHeader: (name: string) => string | null): string {
    const candidates = [getHeader('x-real-ip'), getHeader('x-forwarded-for')?.split(',')[0] ?? null]
    for (const raw of candidates) {
        const ip = raw?.trim() ?? ''
        if (IP_SHAPE.test(ip)) return `ip:${ip}`
    }
    return UNKNOWN_SUBJECT
}
