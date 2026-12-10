import type { StaticImageData } from 'next/image'

import grass from '@/assets/landing/grass.jpg'
import hero from '@/assets/landing/hero.jpg'
import night from '@/assets/landing/night.jpg'

/**
 * 사진 표 하나 — 랜딩 타일과 인증 화면(`AuthShell`)이 함께 읽는다. 사람 없이 코트·공·라켓만(오너 결정 12-10). 색은 사진이 낸다: 타일은 회색 면이고 칠한 면은 노랑 로고 하나다.
 *
 * 원본은 생성 이미지(PNG 2048px 안팎)다. 오른쪽 아래 구석의 생성 도구 표식을 잘라내고 긴 변 1600px JPEG로 줄였다.
 * 정적 import라 크기·흐림 자리표시가 빌드 때 만들어진다(`public/`이 아니다 — 미들웨어도 거치지 않는다).
 *
 * 글자가 올라가는 사진(`hero`·`night`)은 글자 자리를 비워 찍었고, 그 위에 스크림 한 겹을 둔다(`PhotoBackdrop`).
 * 스크림 값은 글자 자리의 밝은 쪽 1%를 재어 정했다(12-10 실측, 글자 = 다크 `foreground`):
 *   · hero  본문 위 — 스크림 50%에서 4.8:1(가장 밝은 점) · 8.1:1(밝은 1%)
 *   · night 큰 문장 위 — 스크림 40%에서 3.9:1(가장 밝은 점) · 9.9:1(밝은 1%)
 * 사진을 바꾸면 다시 잰다.
 */
export type PhotoSlot = 'hero' | 'grass' | 'night' | 'authLogin' | 'authSignup' | 'authQuiet'

export const PHOTOS: Record<PhotoSlot, { src: StaticImageData; alt: string }> = {
    hero: { src: hero, alt: '석양이 비치는 클레이 코트의 흰 라인 옆에 놓인 테니스공' },
    grass: { src: grass, alt: '잔디 코트의 베이스라인 옆에 놓인 테니스공' },
    night: { src: night, alt: '밤의 하드 코트에 놓인 라켓과 공 두 개, 그 뒤로 드리운 네트 그림자' },
    // 인증 화면 — 전용 사진(세로 3:4)이 오기 전까지 랜딩 사진을 빌려 쓴다(12-10). 바꾸면 `AuthShell`의 스크림을 다시 잰다
    authLogin: { src: hero, alt: '석양이 비치는 클레이 코트의 흰 라인 옆에 놓인 테니스공' },
    authSignup: { src: grass, alt: '잔디 코트의 베이스라인 옆에 놓인 테니스공' },
    authQuiet: { src: night, alt: '밤의 하드 코트에 놓인 라켓과 공 두 개, 그 뒤로 드리운 네트 그림자' },
}
