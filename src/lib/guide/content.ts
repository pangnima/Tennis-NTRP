/**
 * 안내 문구의 단일 출처 — 사용 가이드 페이지와 랜딩(「이렇게 씁니다」 타일)이 같은 데이터를 읽는다.
 * 메뉴 이름은 문자열로 다시 적지 않고 `NAV_LABEL`을 보간한다(메뉴를 바꾸면 안내가 따라온다).
 *
 * 12-10 다시 씀 — 메뉴 순서가 아니라 **하려는 일의 순서**(매칭으로 치기 → 초대받았을 때 → 매칭 없이 기록 → 고치기 → 돌아오는 것).
 * 한 단계 = 제목 한 줄 + 문장 한두 개. 화면에서 누를 버튼·칸 이름은 `[참가 신청]`처럼 대괄호로 적는다 —
 * 가이드 화면이 그 부분을 이름표 모양으로 그린다(`splitGuideText`). 수치·기간은 코드의 규칙에서 옮긴다.
 * 설명해야 할 것이 늘면 화면을 먼저 의심한다(설계 원칙 ④).
 */
import { MATCH_NEW_PATH, NAV_LABEL, RECORD_PATH, STATS_PATH } from '@/lib/nav-items'

export type GuideStep = { title: string; body: string }
export type GuideLink = { href: string; label: string }
export type GuideFlow = {
    id: string
    title: string
    summary: string
    steps: GuideStep[]
    /** 그 절의 화면으로 가는 바로가기 — 비로그인은 로그인을 거쳐 그 화면으로 간다 */
    links?: GuideLink[]
    /** 절 옆에 붙는 실제 화면 조각 */
    preview?: 'match' | 'record' | 'tier'
}
export type GuideFaq = { q: string; a: string }

/** 처음부터 끝까지 네 단계 — 가이드 첫 절과 랜딩의 「이렇게 씁니다」 타일이 함께 쓴다 */
export const GUIDE_OVERVIEW: GuideFlow = {
    id: 'overview',
    title: '이렇게 씁니다',
    summary: '같이 칠 사람을 모으거나, 이미 친 경기를 적으면 바로 전적에 쌓이고 통계와 랭킹이 됩니다.',
    steps: [
        { title: NAV_LABEL.newMatch, body: '같이 칠 사람이 필요하면 일정과 코트를 정해 매칭을 엽니다. 매칭 안에서 대진을 짜고 스코어까지 적습니다.' },
        { title: NAV_LABEL.record, body: '매칭 없이 이미 친 경기는 한 장에 상대와 스코어를 넣습니다. 상대가 회원이 아니어도 됩니다.' },
        { title: '바로 반영', body: '저장하면 참가한 회원 모두의 전적에 곧바로 들어갑니다. 확인이나 승인을 기다리지 않고, 틀리면 참가자 누구나 고칩니다.' },
        { title: `${NAV_LABEL.stats} · ${NAV_LABEL.ranking}`, body: '쌓인 게임으로 승률·강약점·맞대결을 보고, NTRP가 오르내리며 티어 순위가 정해집니다.' },
    ],
}

export const GUIDE_FLOWS: GuideFlow[] = [
    {
        id: 'match',
        title: '매칭으로 치기',
        summary: '일정을 잡고 사람을 모아, 친 게임을 매칭 안에서 바로 적습니다.',
        links: [{ href: MATCH_NEW_PATH, label: NAV_LABEL.newMatch }, { href: '/matches', label: NAV_LABEL.matches }],
        preview: 'match',
        steps: [
            { title: '매칭 만들기', body: '종목·날짜·시작과 종료 시각·코트명·방 제목을 적습니다. 코트 비용과 인원을 적으면 목록에 1인당 금액이 보입니다.' },
            { title: '공개로 모으기', body: '공개 매칭은 목록에서 누구나 [참가 신청]을 누르고, 호스트가 [승인]해야 참가자가 됩니다.' },
            { title: '아는 사람끼리', body: '비공개 매칭은 입장 비밀번호를 아는 사람만 들어옵니다. 호스트가 [회원 초대]하거나 [초대 링크 복사]로 보낸 링크로 온 사람은 바로 참가자가 됩니다.' },
            { title: '비회원도 명단에', body: '참가자 표 아래 [+ 비회원 추가]로 이름·NTRP·성별·주력손을 적어 넣습니다. 비회원도 인원에 들어갑니다.' },
            { title: '모집 끝내기', body: '인원이 차면 새 신청이 막힙니다. 호스트는 언제든 [모집 마감]으로 닫고 [마감 해제]로 다시 엽니다.' },
            { title: '대진 짜기', body: '게임 보드에 게임마다 선수를 배치합니다. [자동 대진표]는 코트 수와 1인당 게임 수로 고르게 짜 줍니다. 복식은 팀의 위 = 포, 아래 = 백입니다.' },
            { title: '스코어 넣기', body: '경기가 끝나면 짜 둔 대진에 스코어만 넣고 줄마다 [저장]합니다. 여러 줄은 [모두 저장]으로 한 번에 저장합니다.' },
            { title: '마무리', body: '모든 게임을 적었으면 호스트가 [최종 확정]을 눌러 잠급니다.' },
        ],
    },
    {
        id: 'invited',
        title: '초대받았을 때',
        summary: '받은 초대 링크를 열면 로그인하지 않아도 매칭과 명단이 보입니다.',
        steps: [
            { title: '회원으로 참가', body: '[회원으로 참가]를 누르고 로그인하거나 가입하면 바로 참가자가 됩니다.' },
            { title: '비회원으로 참가', body: '[비회원으로 참가]를 누르고 이름·NTRP·성별·주력손을 적으면 명단에 「비회원」으로 오릅니다. 스코어는 회원 참가자가 적습니다.' },
            { title: '다시 열면', body: '같은 기기에서 링크를 다시 열면 내 이름과 내 게임이 강조되고 [참가 취소]도 할 수 있습니다. 다른 기기에서는 명단의 내 이름을 누릅니다.' },
            { title: '링크가 닫힐 때', body: '초대 링크는 매칭이 끝나고 7일 뒤에 닫힙니다.' },
        ],
    },
    {
        id: 'record',
        title: '매칭 없이 기록하기',
        summary: `이미 친 경기를 「${NAV_LABEL.record}」 한 장에 적습니다.`,
        links: [{ href: RECORD_PATH, label: NAV_LABEL.record }],
        preview: 'record',
        steps: [
            { title: '경기 정보', body: '종목·날짜·시작과 종료 시각을 고릅니다. 코트명은 선택이고, 줄임말이나 초성(ㅇㄹㅍ)으로도 찾아집니다.' },
            { title: '누구와', body: '회원은 이름으로 검색해 줄 끝 [추가]를 누르고, 회원이 아니면 [+ 비회원]으로 넣습니다. 넣은 사람은 위 목록 하나에 모입니다.' },
            { title: '게임', body: '한 줄이 한 게임입니다. 줄마다 대진을 고르고 스코어를 적습니다. 복식은 팀의 위 = 포, 아래 = 백이고 가운데 화살표로 두 자리를 바꿉니다.' },
            { title: '여러 게임', body: '[게임 추가]를 누르면 윗줄의 대진을 이어받은 줄이 생깁니다. 상대나 파트너를 바꿔 친 게임도 한 장에 적고 [경기 저장]을 누릅니다.' },
        ],
    },
    {
        id: 'confirm',
        title: '고치기와 잠금',
        summary: '기록은 바로 반영되고, 확정하면 잠깁니다.',
        steps: [
            { title: '누구나 고칩니다', body: `확정 전에는 그 경기의 참가자 누구나 스코어를 고치거나 지웁니다. 누가 무엇을 바꿨는지는 「${NAV_LABEL.games}」의 「수정 기록」에 남습니다.` },
            { title: '잠그는 사람', body: '매칭은 호스트가 [최종 확정]을, 매칭 없이 적은 경기는 기록한 사람이 [확정]을 누릅니다. 틀린 것을 찾으면 확정한 사람이 [확정 취소]로 풉니다.' },
            { title: '저절로 잠길 때', body: '매칭은 끝나고 7일 뒤(스코어가 적힌 게임이 있을 때), 매칭 없이 적은 경기는 경기 다음 날부터 7일 뒤에 잠깁니다.' },
        ],
    },
    {
        id: 'stats',
        title: '기록이 돌아오는 것',
        summary: '게임이 쌓이면 전적·통계·랭킹이 채워집니다.',
        links: [{ href: STATS_PATH, label: NAV_LABEL.stats }, { href: '/ranking', label: NAV_LABEL.ranking }],
        preview: 'tier',
        steps: [
            { title: NAV_LABEL.games, body: '내가 뛴 게임이 모입니다. 같은 매칭이나 같은 자리에서 친 게임은 한 묶음이고, 종목·승패로 거를 수 있습니다.' },
            { title: '한 게임 = 스코어 하나', body: '6:4, 3:6으로 두 번 쳤으면 2게임 1승 1패입니다.' },
            { title: 'NTRP', body: '가입 때 고른 값에서 출발해, 상대의 NTRP와 승패로 게임마다 오르내립니다.' },
            { title: '티어와 점수', body: '티어는 NTRP를 0.5씩 묶은 이름이고, 점수(P)는 티어 안의 위치입니다. 100P가 되면 다음 티어로 올라갑니다.' },
            { title: NAV_LABEL.ranking, body: '5게임 이상 뛴 회원이 티어와 점수 순으로 오릅니다. 단식과 복식을 따로 봅니다.' },
        ],
    },
]

/** 자주 묻는 것 — 화면이 바뀌면 함께 고친다. 아이디 찾기 답은 메일 발송이 켜졌는지에 따라 다르다 */
export function guideFaq(mailEnabled: boolean): GuideFaq[] {
    return [
        {
            q: '아이디나 비밀번호를 잊었어요',
            a: mailEnabled
                ? '로그인 화면의 [아이디 찾기]·[비밀번호 찾기]에서 가입한 이메일로 안내를 받습니다.'
                : '로그인 화면의 [아이디 찾기]에서 이름과 이메일로 가린 아이디를 볼 수 있습니다. 비밀번호 재설정은 지금은 운영자에게 문의해 주세요.',
        },
        { q: '카카오톡에서 구글 로그인이 안 돼요', a: '구글이 앱 안 브라우저의 로그인을 막습니다. 안내의 [다른 브라우저로 열기]를 누르거나 Safari·Chrome에서 주소를 여세요.' },
        { q: '비회원으로 친 기록이 가입하면 이어지나요?', a: '이어지지 않습니다. 비회원은 이름으로만 적힌 선수라 계정과 연결할 수 없습니다.' },
        { q: '내 통계를 숨기고 싶어요', a: `「${NAV_LABEL.settings}」에서 [전적 통계 공개]를 끄면 다른 회원의 화면과 랭킹에서 빠집니다. 내 화면에서는 그대로 보입니다.` },
        { q: '탈퇴하면 기록은 어떻게 되나요?', a: '함께 친 게임에는 「탈퇴」 표시와 함께 남습니다. 같은 이메일로 다시 가입할 수 있지만 새 계정이라 기록은 이어지지 않습니다.' },
        { q: '알림은 언제 오나요?', a: '매칭에 추가되거나 신청이 승인되는 등 일이 일어났을 때와 경기 전날 저녁에 옵니다. 무엇을 하라고 재촉하는 알림은 없습니다.' },
    ]
}

/** 가이드 문장을 글자와 버튼 이름(`[...]`)으로 나눈다 — 화면이 버튼 이름을 이름표로 그린다 */
export function splitGuideText(text: string): { text: string; ui: boolean }[] {
    return text.split(/(\[[^\]]+\])/).filter(Boolean).map((part) =>
        part.startsWith('[') && part.endsWith(']') ? { text: part.slice(1, -1), ui: true } : { text: part, ui: false },
    )
}
