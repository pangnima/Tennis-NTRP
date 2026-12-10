import type { StaticImageData } from 'next/image'

import grass from '@/assets/landing/grass.jpg'
import hero from '@/assets/landing/hero.jpg'
import night from '@/assets/landing/night.jpg'
import authLogin from '@/assets/photos/auth-login.jpg'
import authQuiet from '@/assets/photos/auth-quiet.jpg'
import authSignup from '@/assets/photos/auth-signup.jpg'
import cta from '@/assets/photos/cta.jpg'
import inviteBand from '@/assets/photos/invite-band.jpg'
import out404 from '@/assets/photos/out-404.jpg'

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
 *   · authLogin  큰 문장(아래 왼쪽) — 사진 카드 약 415×876(화면 높이 − 24), 세로 막 70→20→80%에서 7.2:1(가장 밝은 점)
 *   · authSignup 큰 문장 — 같은 막에서 5.6:1
 *   · cta        버튼 글자(본문 크기) — 넓으면 가로 막 90→75→30%에서 8.9:1 · 제목 4.4:1 / 좁으면 고른 막 70%에서 6.0:1
 *   · out404     본문 — 가로 막 80→50→10%, 사진 위치 80%에서 넓은 화면 10.1:1 · 좁은 화면 8.6:1
 *   (inviteBand·authQuiet는 글자를 올리지 않는다 — 좁은 화면의 인증 띠 위 로고는 그림이라 재지 않는다)
 * 사진을 바꾸면 다시 잰다.
 */
export type PhotoSlot = 'hero' | 'grass' | 'night' | 'authLogin' | 'authSignup' | 'authQuiet' | 'cta' | 'inviteBand' | 'out404'

export const PHOTOS: Record<PhotoSlot, { src: StaticImageData; alt: string }> = {
    hero: { src: hero, alt: '석양이 비치는 클레이 코트의 흰 라인 옆에 놓인 테니스공' },
    grass: { src: grass, alt: '잔디 코트의 베이스라인 옆에 놓인 테니스공' },
    night: { src: night, alt: '밤의 하드 코트에 놓인 라켓과 공 두 개, 그 뒤로 드리운 네트 그림자' },
    // 인증 화면(세로 3:4, `src/assets/photos/`) — 생성 표식이 있는 아래 가장자리를 잘라냈다
    authLogin: { src: authLogin, alt: '이른 아침 하드 코트의 흰 베이스라인 위에 놓인 테니스공' },
    authSignup: { src: authSignup, alt: '클레이 코트 옆 나무 벤치에 놓인 새 공 세 개와 라켓' },
    authQuiet: { src: authQuiet, alt: '어스름의 네트 아래 코트에 놓인 테니스공 하나' },
    // 그 밖의 가장자리 화면 — 랜딩 마지막 유도 · 초대 화면 머리 띠(오른쪽 표식은 오른쪽 가장자리를 잘라냈다) · 404
    cta: { src: cta, alt: '아침 햇살이 드는 클레이 코트 가장자리의 공 바구니' },
    inviteBand: { src: inviteBand, alt: '하드 코트 위에 엇갈려 놓인 라켓 두 자루와 테니스공 네 개' },
    out404: { src: out404, alt: '베이스라인을 넘어 코트 뒤 구석 펜스 앞까지 굴러간 테니스공' },
}
