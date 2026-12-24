import type { BracketMode } from './types'

/**
 * `/bracket`의 **정적 설명** — 방식 넷과 자주 묻는 질문. 서버가 그려 검색이 읽는 글자다(작성기 자체는 브라우저에서 돈다).
 * 버튼 이름은 화면의 것과 같게 적는다(`[버튼]`은 굵은 글자로 그려진다 — `GuideText`).
 */
export const BRACKET_DESCRIPTION = '가입 없이 30초 만에 만드는 테니스 대진표 — 무작위 · NTRP 균형 · 조별 · 교류전'

export const BRACKET_MODE_GUIDE: ReadonlyArray<{ mode: BracketMode; title: string; body: string }> = [
    {
        mode: 'random', title: '무작위 — 골고루 섞기',
        body: '실력과 상관없이 파트너와 상대가 매번 바뀝니다. 한 사람이 남보다 두 게임 더 치는 일은 없고(출전 차이는 한 게임까지), 같은 짝이 다시 만나면 포 · 백 자리를 바꿉니다.',
    },
    {
        mode: 'ntrp', title: 'NTRP 균형 — 비슷한 팀끼리',
        body: '적어 넣은 NTRP로 두 팀의 합이 비슷해지게 짝을 맞춥니다. NTRP를 모르는 사람은 비워 두면 다른 사람들의 평균으로 계산합니다.',
    },
    {
        mode: 'group', title: '조별 — 상급조 · 중급조처럼',
        body: '명단을 두 조로 나누고 같은 조 안에서만 대진을 만듭니다. 코트는 조마다 1면씩 쓰고 남는 면은 인원이 많은 조에 돌아갑니다. 코트가 1면이면 두 조가 번갈아 칩니다.',
    },
    {
        mode: 'interclub', title: '교류전 — 우리 팀 대 상대 팀',
        body: '같은 팀끼리 짝이 되어 상대 팀하고만 겨룹니다. 클럽 교류전이나 청백전에 씁니다. 팀 안에서는 모두가 비슷한 횟수로 나갑니다.',
    },
]

export const BRACKET_FAQ: ReadonlyArray<{ q: string; a: string }> = [
    { q: '가입해야 쓸 수 있나요?', a: '아니요. 이 화면은 가입 · 로그인 없이 씁니다. 명단은 이 기기의 브라우저에만 저장되고 서버로 보내지 않습니다. 대진표 아래 「이 대진표로 매칭 만들기」로 매칭을 만들 때에만 그 매칭의 참가자로 저장됩니다.' },
    {
        q: '명단을 한 번에 넣을 수 있나요?',
        a: '[명단 붙여넣기]에 단톡방의 참석 명단을 그대로 붙이면 됩니다. 한 줄에 한 사람(「홍길동 남 3.0」)도, 쉼표로 이어 쓴 것도, 「1. 홍길동」처럼 번호가 붙은 것도 읽습니다. 성별과 NTRP는 있으면 읽고 없으면 비워 둡니다.',
    },
    { q: '몇 명 · 몇 게임까지 되나요?', a: '한 번에 40명 · 48게임까지입니다. 코트는 1~4면, 1인당 1~8게임을 고릅니다. 게임 하나를 30분으로 어림해 걸리는 시간을 함께 알려 드립니다.' },
    { q: '대진이 마음에 들지 않으면요?', a: '[다시 뽑기]를 누르면 같은 조건으로 다른 대진을 만듭니다. 사람이 적거나 실력 균형이 하나로 정해지는 구성은 다시 뽑아도 같을 수 있습니다.' },
    {
        q: '단톡방에는 어떻게 보내나요?',
        a: '[문구 복사]로 글자 대진표를 붙여넣거나, [이미지 저장]으로 그림을 받아 올리거나, [링크 복사](휴대폰에서는 [링크 보내기])로 주소를 보냅니다. 링크에는 명단과 대진표가 담겨 있어 받은 사람도 같은 표를 봅니다.',
    },
    { q: '내 게임만 볼 수 있나요?', a: '대진표 위의 이름을 누르면 그 사람의 게임과 쉬는 차례가 강조됩니다. 링크로 받은 사람도 똑같이 쓸 수 있습니다.' },
    {
        q: '스코어도 적을 수 있나요?',
        a: '이 화면은 대진표만 만듭니다. 스코어를 적고 전적 · 통계 · NTRP 변화까지 보려면 대진표 아래 「이 대진표로 매칭 만들기」를 눌러 주세요. 로그인(가입)하면 지금 짠 명단과 대진이 그대로 매칭으로 옮겨지고, 명단의 사람은 비회원 참가자로 · 대진은 예정 게임으로 들어갑니다. 스코어는 그 매칭에서 적습니다.',
    },
]

/**
 * 검색 엔진에 건네는 구조화 데이터(JSON-LD) — 이 화면이 **무료 웹 도구**이고 아래 문답이 **자주 묻는 질문**임을 말한다.
 * 화면의 글자와 같은 출처(`BRACKET_FAQ`)에서 만든다 — 따로 적으면 화면과 어긋난다. `<`는 스크립트 태그를 닫지 못하게 바꿔 싣는다.
 */
export function bracketJsonLd(siteUrl: string): string {
    const url = `${siteUrl.replace(/\/$/, '')}/bracket`
    const graph = [
        {
            '@type': 'WebApplication', '@id': `${url}#app`, name: '테니스 대진표 만들기', url, description: BRACKET_DESCRIPTION,
            applicationCategory: 'SportsApplication', operatingSystem: 'Any', inLanguage: 'ko', isAccessibleForFree: true,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'KRW' },
        },
        {
            '@type': 'FAQPage', '@id': `${url}#faq`,
            mainEntity: BRACKET_FAQ.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
        },
    ]
    return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
}
