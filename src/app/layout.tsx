import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import localFont from 'next/font/local'
import './globals.css'
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register'
import { ThemeProvider } from '@/components/theme/theme-provider'
import { DEFAULT_SITE_URL } from '@/lib/site-url'

const geistSans = Geist({
    variable: '--font-geist-sans',
    subsets: ['latin'],
})

const geistMono = Geist_Mono({
    variable: '--font-geist-mono',
    subsets: ['latin'],
})

// Pretendard 가변폰트 자체 호스팅 (Google Fonts 미제공 → next/font/local)
const pretendard = localFont({
    src: './fonts/PretendardVariable.woff2',
    variable: '--font-pretendard',
    display: 'swap',
    weight: '45 920', // 가변 axis 범위
})

export const metadata: Metadata = {
    // 배포 도메인. NEXT_PUBLIC_SITE_URL 미설정/빈 값이면 기본 도메인으로 폴백.
    // (|| 사용: .env.local에 빈 문자열로 존재해도 안전하게 폴백)
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || DEFAULT_SITE_URL),
    title: {
        default: 'ntrp.me — 테니스 매칭·경기 기록',
        template: '%s · ntrp.me',
    },
    description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
    // 홈 화면에서 앱처럼 열린다(PWA 1단계). 매니페스트는 app/manifest.ts가 만들고 Next가 자동으로 링크한다.
    applicationName: 'ntrp.me',
    appleWebApp: {
        capable: true,
        title: 'ntrp.me',
        statusBarStyle: 'default',
    },
    openGraph: {
        // images는 src/app/opengraph-image.tsx(파일 컨벤션)가 자동 주입한다.
        siteName: 'ntrp.me',
        title: 'ntrp.me — 테니스 매칭·경기 기록',
        description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
        url: '/',
        locale: 'ko_KR',
        type: 'website',
    },
    twitter: {
        // twitter:image는 og:image로 폴백된다. 카카오/슬랙/페북은 og:image 사용.
        card: 'summary_large_image',
        title: 'ntrp.me — 테니스 매칭·경기 기록',
        description: '친 게임의 스코어를 적으면 상대와 결과에 맞춰 내 NTRP가 게임마다 조정되고, 승률·강약점·랭킹이 쌓이는 테니스 기록 서비스',
    },
}

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    // 노치/홈 인디케이터 영역까지 활용 + safe-area-inset env() 값 활성화
    viewportFit: 'cover',
    // 모바일 브라우저 크롬 색 — globals.css의 --background와 같은 값 (docs/design-system.md §1)
    themeColor: [
        { media: '(prefers-color-scheme: light)', color: '#f4f7f9' },
        { media: '(prefers-color-scheme: dark)', color: '#0b1319' },
    ],
}

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    return (
        <html
            lang="ko"
            suppressHydrationWarning
            className={`${pretendard.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
        >
            <body className="min-h-full bg-background">
                <ThemeProvider attribute="class" defaultTheme="dark" disableTransitionOnChange>
                    {children}
                    <ServiceWorkerRegister />
                </ThemeProvider>
            </body>
        </html>
    )
}
