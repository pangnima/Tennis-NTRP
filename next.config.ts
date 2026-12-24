import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    /**
     * 서버 액션 본문 한계(기본 1MB). 프로필 사진은 필드가 **브라우저에서 512px로 줄여** 보내므로(F-15)
     * 정상 경로는 100KB 안팎이다. 2MB는 축소를 우회한 제출이 액션 안의 사람 말 검사
     * (`avatarFileError`, 1MB)에 닿게 두는 여유일 뿐이다. 더 올리지 않는다 — Vercel 함수의 요청 본문
     * 상한이 4.5MB라 "큰 파일을 그대로 받는" 해법은 배포에서 성립하지 않는다.
     */
    experimental: {
        serverActions: { bodySizeLimit: '2mb' },
    },
    // OG 이미지 라우트가 런타임에 읽는 정적 폰트를 배포 번들에 포함시킨다 — 두 이미지 라우트가 같은 폰트를 읽는다
    // (초대 링크의 카드도 같은 글꼴, 12-18). 키는 **glob**(picomatch)이고 라우트 이름에는 해시가 붙는다
    // (`/invite/[token]/opengraph-image-1u5xci` — `[token]`는 glob에서는 문자 클래스라 `*`로 적는다).
    outputFileTracingIncludes: {
        '/opengraph-image': ['./src/lib/og/Pretendard-SemiBold.otf', './src/assets/landing/og-*.jpg'],
        '/invite/*/opengraph-image*': ['./src/lib/og/Pretendard-SemiBold.otf'],
        // 경기 결과 공유 카드(12-23) — `[gameId]`도 glob에서는 문자 클래스라 `*`로 적는다
        '/games/share/*': ['./src/lib/og/Pretendard-SemiBold.otf'],
    },
    /**
     * 보안 헤더 — 브라우저가 이 사이트를 다루는 기본 자세를 좁힌다(12-16).
     *   · `X-Frame-Options: DENY` — 남의 사이트가 우리 화면을 프레임에 넣어 로그인한 사람을 눌러 보게 하는 길을 막는다
     *     (우리 자신도 프레임하지 않는다 — 임베드하는 화면이 없다)
     *   · `Referrer-Policy` — 다른 사이트로 나갈 때 주소(토큰이 붙은 초대 링크·`?next=`)를 통째로 넘기지 않는다
     *   · `X-Content-Type-Options: nosniff` — 서버가 준 타입을 브라우저가 재해석하지 않게(업로드된 사진·`.woff2` 포함)
     *   · `Permissions-Policy` — 쓰지 않는 기기 권한(카메라·마이크·위치·결제·USB)을 열지 않는다. 알림은 우리가 쓰므로 건드리지 않는다
     * 초대 링크·OG 이미지·폰트·Supabase·Vercel 로그인은 모두 이 사이트 안에서(또는 서버에서) 동작해 영향이 없다.
     */
    async headers() {
        return [
            {
                source: '/:path*',
                headers: [
                    { key: 'X-Frame-Options', value: 'DENY' },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
                ],
            },
        ]
    },
    async redirects() {
        return [
            // 옛 라우트 — /dashboard·/clubs(Week 69에 UI 삭제, 태그 frozen-clubs-ui-2026-09-16)는 루트로.
            // 미들웨어가 로그인 상태면 프로필로 보낸다.
            { source: '/dashboard', destination: '/', permanent: true },
            // 클럽(P8, 12-24)은 오픈 스위치가 켜진 배포에서만 열린다 — 꺼진 배포(운영)는 지금까지처럼 루트로 돌린다
            // (`src/lib/clubs/open.ts`와 같은 값. 이 파일은 앱 밖에서 읽혀 그 상수를 import하지 않는다)
            ...(process.env.NEXT_PUBLIC_CLUBS_OPEN === '1' ? [] : [{ source: '/clubs/:path*', destination: '/', permanent: false }]),
            // Week 72 재구축 — 옛 경로의 북마크·알림 링크가 404 대신 새 화면에 닿게
            { source: '/match-rooms/new', destination: '/matches/new', permanent: false },
            { source: '/match-rooms/:path*', destination: '/matches', permanent: false },
            { source: '/me/match-rooms', destination: '/matches?tab=mine', permanent: false },
            { source: '/me/match-requests', destination: '/matches?tab=mine', permanent: false },
            { source: '/me/personal-matches/new', destination: '/record', permanent: false },
            { source: '/me/personal-matches/:path*', destination: '/games', permanent: false },
            { source: '/me/personal-matches', destination: '/games', permanent: false },
            { source: '/me/analytics', destination: '/home', permanent: false },
            { source: '/tiers', destination: '/', permanent: false },
        ]
    },
    /**
     * ⚠ 여기 등록하는 것은 **우리가 URL을 쥔 이미지**뿐이다(Supabase 스토리지 `avatars` 버킷).
     *
     * **사용자 아바타는 `next/image`로 그리지 않는다.** 소셜 가입자의 `users.profile_image`에는
     * provider가 준 외부 URL이 들어온다(구글: `https://lh3.googleusercontent.com/a/…=s96-c`).
     * 등록되지 않은 호스트를 `<Image src>`에 넣으면 `Invalid src prop`이 **렌더 중 throw**되어
     * 그 화면이 error 경계로 통째로 대체된다 — Week 56에 `/profile/settings`가 그렇게 죽었다.
     *
     * 호스트를 하나씩 더해 막는 것은 틀린 수다: 구글만 해도 lh3~lh6이고 카카오를 켜면
     * k.kakaocdn.net이 따라오며 provider는 언제든 호스트를 바꾼다. **열린 집합에 허용목록을 쓰면
     * 안 된다.** 대신 아바타는 shadcn `Avatar`/`AvatarImage`(네이티브 <img>)로 그린다 —
     * 헤더·프로필·참가자 표가 이미 전부 그렇다.
     *
     * 최적화가 정말 필요해지면 호스트를 늘리지 말고 가입 시 provider 사진을 우리 `avatars`
     * 버킷으로 복사해 URL을 우리 것으로 닫는다(백로그).
     *
     * 호스트가 `*.supabase.co`인 이유(Week 68): dev·prod 프로젝트가 둘이라 ref를 박으면 환경마다
     * 설정이 갈린다. 위 원칙("열린 집합에 허용목록 금지")과 어긋나지 않는다 — 경로가 **우리 버킷**으로
     * 닫혀 있고, 호스트는 우리 프로젝트 둘 중 하나다(사용자 데이터가 고르는 값이 아니다).
     */
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: '*.supabase.co',
                pathname: '/storage/v1/object/public/avatars/**',
            },
        ],
    },
};

export default nextConfig;
