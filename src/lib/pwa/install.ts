/**
 * 「앱 설치」 진입점의 순수 규칙 — 어느 기기에서 무엇을 그리는가, 아이폰의 안내 문구는 무엇인가.
 *
 * 기기는 셋으로 갈린다:
 * - **이미 설치한 앱(standalone)** — 버튼도 배너도 없다(설치할 것이 없다).
 * - **설치 창을 여는 브라우저**(안드로이드·PC의 크롬·엣지·삼성 인터넷) — `beforeinstallprompt`를 붙잡아 두었다가
 *   누른 자리에서 `prompt()`로 OS 설치 창을 띄운다(`install-prompt.ts`).
 * - **아이폰·아이패드의 사파리** — 그런 이벤트가 없다. 「공유(□↑) → 홈 화면에 추가」가 유일한 길이라
 *   버튼이 **안내 시트**를 연다(`IOS_INSTALL_GUIDE`). 아이폰은 홈 화면에 추가한 앱에서만 푸시를 받는다(iOS 16.4+).
 *
 * 그 밖(파이어폭스 PC · 아이폰의 크롬·엣지)은 설치할 길이 없어 아무것도 그리지 않는다 — 아이폰의 다른 브라우저에는
 * 「홈 화면에 추가」 자체가 없다(같은 WebKit이라도 메뉴가 없다). 그 브라우저 사용자는 사파리로 열어야 한다.
 */
export type InstallMode = 'hidden' | 'prompt' | 'ios_guide'

export type InstallEnvironment = {
    /** 홈 화면에 추가한 앱으로 열려 있는가(주소창 없는 전체 화면) */
    standalone: boolean
    /** 아이폰·아이패드의 사파리인가 */
    iosSafari: boolean
    /** 브라우저가 설치 창을 열 수 있는가(`beforeinstallprompt`를 붙잡아 두었는가) */
    canPrompt: boolean
}

export function installMode(env: InstallEnvironment): InstallMode {
    if (env.standalone) return 'hidden'
    if (env.canPrompt) return 'prompt'
    if (env.iosSafari) return 'ios_guide'
    return 'hidden'
}

/**
 * 아이폰·아이패드의 사파리인가 — `beforeinstallprompt`가 없고 「홈 화면에 추가」가 있는 유일한 브라우저다.
 * 아이패드의 사파리는 iPadOS 13부터 데스크톱 UA(`MacIntel`)로 오므로 손가락 점(`maxTouchPoints`)까지 본다.
 * 아이폰의 크롬·파이어폭스·엣지·오페라는 UA로 가른다(그 브라우저에는 「홈 화면에 추가」가 없다).
 */
export function isIosSafari(nav: { userAgent: string; platform: string; maxTouchPoints: number }): boolean {
    const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
    if (!ios) return false
    return !/CriOS|FxiOS|EdgiOS|OPiOS/.test(nav.userAgent)
}

/** 아이폰 설치 안내 — 시트가 그리는 순서. 홈 카드·알림 목록·내 정보가 함께 쓰는 한 줄(`IOS_INSTALL_STEPS`)도 여기서 나온다 */
export const IOS_INSTALL_GUIDE = {
    title: '아이폰은 홈 화면에 추가하면 앱처럼 열립니다',
    summary: '홈 화면에 추가한 앱에서만 휴대폰 알림을 받습니다(iOS 16.4 이상).',
    steps: [
        { title: '공유 버튼 누르기', body: '사파리의 아래쪽(위쪽일 수 있습니다) 가운데에 있는 공유 버튼(□↑)을 누릅니다.' },
        { title: '「홈 화면에 추가」 고르기', body: '공유 메뉴를 내려 「홈 화면에 추가」를 누르고, 오른쪽 위 [추가]를 누릅니다.' },
        { title: '앱으로 열어 다시 로그인', body: '홈 화면의 ntrp.me 아이콘으로 엽니다. 설치한 앱은 사파리와 로그인이 따로라 한 번 더 로그인합니다.' },
        { title: '알림 켜기', body: '앱에서 [알림 켜기]를 누르고 브라우저가 묻는 알림을 허용합니다.' },
    ],
} as const

/** 한 문장짜리 요약 — 홈 카드·알림 목록 한 줄·내 정보가 쓴다(설치가 꼭 필요한 기기는 아이폰뿐) */
export const IOS_INSTALL_STEPS = '사파리의 공유 버튼(□↑) → 「홈 화면에 추가」를 누른 뒤, 홈 화면의 ntrp.me 아이콘으로 열어 다시 로그인하고 알림을 켜 주세요.'
