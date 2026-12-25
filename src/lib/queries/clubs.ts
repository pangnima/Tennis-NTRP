import 'server-only'

import { CLUB_ROLE_ORDER, isClubRole, type ClubRole, type ClubStanding } from '@/lib/clubs/club'
import { clubLogoUrl } from '@/lib/clubs/logo'
import { CLUBS_OPEN } from '@/lib/clubs/open'
import type { ClubRecurring } from '@/lib/clubs/recurring'
import { clubRankingMinGames, clubRankingSince, type ClubRankingKind, type ClubRankingPeriod } from '@/lib/clubs/ranking'
import type { ClubRegion } from '@/lib/clubs/regions'
import { titlePattern } from '@/lib/community/post'
import { PERSON_COLUMNS, toPerson, type PersonRow } from '@/lib/queries/matches'
import type { OpponentCandidate } from '@/lib/queries/users'
import { supabaseEnv } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'
import type { CourtSurface, MatchType } from '@/types'
import type { Database } from '@/types/supabase'

/**
 * 클럽(0151)의 읽기 — 가르는 것은 RLS다: 클럽 행은 「닫히지 않음 ∧ ((공개 ∧ 숨김 아님) ∨ 내 클럽)」, 명단은 같은 클럽 회원만,
 * 신청은 본인과 그 클럽의 클럽장 · 운영진만. 여기서는 화면이 읽는 모양으로 바꿀 뿐이다.
 */
export type Club = {
    id: string
    name: string
    intro: string | null
    region: string
    /** 공개 = 찾기에 보이고 가입 신청을 받는다 · 비공개 = 초대 링크로만 */
    listed: boolean
    memberCount: number
    /** 관리자가 숨겼다 — 클럽 회원에게만 보이고 새 회원을 받지 않는다 */
    hidden: boolean
    /** 로고의 공개 주소(0159) — 없으면 null(이름 첫 글자로 그린다) */
    logoUrl: string | null
}

const CLUB_COLUMNS = 'id, name, intro, region, is_listed, member_count, hidden_at, logo_path'
type ClubRow = { id: string; name: string; intro: string | null; region: string; is_listed: boolean; member_count: number; hidden_at: string | null; logo_path: string | null }

function mapClub(row: ClubRow): Club {
    return {
        id: row.id, name: row.name, intro: row.intro, region: row.region, listed: row.is_listed, memberCount: row.member_count,
        hidden: row.hidden_at != null, logoUrl: clubLogoUrl(row.logo_path, supabaseEnv().url),
    }
}

/** 클럽 한 곳 — 볼 수 없는 클럽(비공개인데 회원이 아님 · 닫힘 · 주소가 틀림)은 가르지 않고 null */
export async function fetchClub(clubId: string): Promise<Club | null> {
    const supabase = await createClient()
    const { data } = await supabase.from('clubs').select(CLUB_COLUMNS).eq('id', clubId).maybeSingle()
    return data ? mapClub(data) : null
}

/** 나와 이 클럽의 사이 — 역할 셋 · 신청 중 · 아무 사이도 아님 */
export async function fetchClubStanding(clubId: string, viewerId: string): Promise<ClubStanding> {
    const supabase = await createClient()
    const [member, application] = await Promise.all([
        supabase.from('club_members').select('role').eq('club_id', clubId).eq('user_id', viewerId).maybeSingle(),
        supabase.from('club_applications').select('club_id').eq('club_id', clubId).eq('user_id', viewerId).maybeSingle(),
    ])
    if (member.data && isClubRole(member.data.role)) return member.data.role
    return application.data ? 'applied' : 'none'
}

/**
 * 내 클럽의 id — 「클럽 매칭」 칩(`lib/matches/fit.ts`)처럼 이름이 필요 없는 자리.
 * 스위치가 꺼진 배포에서는 묻지 않는다(운영의 매칭 리스트 · 홈에 왕복을 더하지 않는다).
 */
export async function fetchMyClubIds(viewerId: string): Promise<Set<string>> {
    if (!CLUBS_OPEN) return new Set()
    const supabase = await createClient()
    const { data } = await supabase.from('club_members').select('club_id').eq('user_id', viewerId)
    return new Set((data ?? []).map((row) => row.club_id))
}

export type MyClub = Club & { role: ClubRole }

/**
 * 내 클럽 — 가입한 클럽(클럽장 → 운영진 → 회원, 그 안에서는 이름순)과 승인을 기다리는 신청(최근 것부터).
 * 신청한 뒤 숨겨진 클럽은 행이 오지 않아 저절로 빠진다.
 */
export async function fetchMyClubs(viewerId: string): Promise<{ joined: MyClub[]; applied: Club[] }> {
    const supabase = await createClient()
    const [members, applications] = await Promise.all([
        supabase.from('club_members').select(`role, clubs(${CLUB_COLUMNS})`).eq('user_id', viewerId),
        supabase.from('club_applications').select(`created_at, clubs(${CLUB_COLUMNS})`).eq('user_id', viewerId).order('created_at', { ascending: false }),
    ])
    const joined = (members.data ?? [])
        .flatMap((row): MyClub[] => (row.clubs && isClubRole(row.role) ? [{ ...mapClub(row.clubs), role: row.role }] : []))
        .sort((a, b) => CLUB_ROLE_ORDER[a.role] - CLUB_ROLE_ORDER[b.role] || a.name.localeCompare(b.name, 'ko'))
    const applied = (applications.data ?? []).flatMap((row) => (row.clubs ? [mapClub(row.clubs)] : []))
    return { joined, applied }
}

/** 찾기 목록의 상한 — 넘으면 이름 · 지역으로 좁히게 한다 */
export const CLUB_FIND_LIMIT = 50

/**
 * 클럽 찾기 — 공개 클럽을 이름 · 지역으로 거른다(회원 많은 순 → 이름순). 내 비공개 클럽도 RLS로는 읽히므로 공개만 따로 건다.
 * 내가 이미 든 클럽도 함께 온다 — 줄의 「가입함」 표시는 화면이 `fetchMyClubs`와 맞춰 본다.
 */
export async function fetchListedClubs(filter: { q: string; region: ClubRegion | null }): Promise<Club[]> {
    const supabase = await createClient()
    let query = supabase.from('clubs').select(CLUB_COLUMNS).eq('is_listed', true).is('hidden_at', null)
    if (filter.region) query = query.eq('region', filter.region)
    if (filter.q) query = query.ilike('name', titlePattern(filter.q))
    const { data } = await query.order('member_count', { ascending: false }).order('name').limit(CLUB_FIND_LIMIT)
    return (data ?? []).map(mapClub)
}

/** 명단의 한 줄 — 참가자 표와 같은 사람 모양(이름은 서버가 가린 라벨) + 역할 */
export type ClubMember = OpponentCandidate & { deleted: boolean; role: ClubRole; joinedAt: string }

/** 명단 — 클럽장 → 운영진 → 회원, 같은 역할 안에서는 가입 순. 클럽 회원이 아니면 RLS가 빈 목록을 준다 */
export async function fetchClubMembers(clubId: string, viewerId: string): Promise<ClubMember[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('club_members')
        .select(`role, joined_at, users(${PERSON_COLUMNS})`)
        .eq('club_id', clubId)
        .order('joined_at')
    return (data ?? [])
        .flatMap((row): ClubMember[] => (row.users && isClubRole(row.role)
            ? [{ ...toPerson(row.users as PersonRow, viewerId), role: row.role, joinedAt: row.joined_at }]
            : []))
        .sort((a, b) => CLUB_ROLE_ORDER[a.role] - CLUB_ROLE_ORDER[b.role])
}

/** 가입 신청자 — 클럽장 · 운영진이 승인을 고를 때 보는 값(신청 순). 인사는 신청자가 적은 한 줄 */
export type ClubApplicant = OpponentCandidate & { deleted: boolean; note: string | null; appliedAt: string }

/** 클럽장 · 운영진이 보는 가입 신청 — 그 밖의 회원에게는 RLS가 본인 것만 준다(부르는 쪽이 자격을 먼저 본다) */
export async function fetchClubApplicants(clubId: string, viewerId: string): Promise<ClubApplicant[]> {
    const supabase = await createClient()
    const { data } = await supabase
        .from('club_applications')
        .select(`note, created_at, users(${PERSON_COLUMNS})`)
        .eq('club_id', clubId)
        .order('created_at')
    return (data ?? []).flatMap((row) => (row.users ? [{ ...toPerson(row.users as PersonRow, viewerId), note: row.note, appliedAt: row.created_at }] : []))
}

/** 초대 링크의 토큰 — 클럽장 · 운영진만. 꺼져 있거나 자격이 없으면 null */
export async function fetchClubInviteToken(clubId: string): Promise<string | null> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_club_invite_token', { p_club_id: clubId })
    return error ? null : (data ?? null)
}

/** 초대 링크로 읽는 클럽 — 이름 · 소개 · 지역 · 인원 · 로고(0159)뿐이다. `id`와 `joined`는 로그인한 사람에게만 온다 */
export type InvitedClub = { id: string | null; name: string; intro: string | null; region: string; memberCount: number; full: boolean; joined: boolean; logoUrl: string | null }

/** 초대 카드 — **비로그인도 읽는다**(열쇠는 32자 토큰). 없는 · 꺼진 링크, 닫힌 · 숨긴 클럽은 null */
export async function fetchInvitedClub(token: string): Promise<InvitedClub | null> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('get_invited_club', { p_token: token })
    if (error || !data || typeof data !== 'object' || Array.isArray(data)) return null
    const text = (v: unknown) => (typeof v === 'string' ? v : null)
    const name = text(data.name)
    const region = text(data.region)
    if (!name || !region) return null
    return {
        id: text(data.id), name, intro: text(data.intro), region,
        memberCount: typeof data.memberCount === 'number' ? data.memberCount : 0,
        full: data.full === true, joined: data.joined === true,
        logoUrl: clubLogoUrl(text(data.logoPath), supabaseEnv().url),
    }
}

/** 클럽 랭킹의 한 줄(0159) — 전체 랭킹(`get_member_rankings`)과 같은 열. 이름은 가리기 전의 값이라 서버에서만 다룬다 */
export type ClubRankingRow = Database['public']['Functions']['get_club_rankings']['Returns'][number]

/**
 * 클럽 랭킹 — 클럽 회원끼리의 순위(`lib/clubs/ranking.ts`). 기간이 「전체」면 티어 순 · 5게임 이상, 「이번 달」이면 그달의 승 → 승률 → 게임 수 순 · 1게임 이상.
 * 클럽 회원이 아니면 DB가 빈 목록을 준다. 통계를 비공개로 둔 회원은 오르지 않는다.
 */
export async function fetchClubRankings(clubId: string, kind: ClubRankingKind, period: ClubRankingPeriod): Promise<ClubRankingRow[]> {
    const supabase = await createClient()
    const { data } = await supabase.rpc('get_club_rankings', {
        p_club_id: clubId, p_kind: kind, p_since: clubRankingSince(period), p_min_games: clubRankingMinGames(period),
    })
    return data ?? []
}

/** 내가 이 클럽의 알림을 껐는가(0159) — 본인만 안다(같은 클럽 회원도 남의 값은 읽지 못한다). 클럽 회원이 아니면 false */
export async function fetchClubMuted(clubId: string): Promise<boolean> {
    const supabase = await createClient()
    const { data } = await supabase.rpc('get_my_club_mute', { p_club_id: clubId })
    return data === true
}

const RECURRING_COLUMNS = 'id, club_id, weekday, start_time, duration_minutes, match_type, surface, court_name, court_no, capacity, court_fee, title, notes'

/**
 * 클럽의 정기 모임 틀(0160) — 클럽당 하나, 없으면 null. 클럽 회원만 읽는다(RLS — 클럽 밖 회원에게는 행째 없다).
 * 시각은 DB의 'HH:MM:SS'에서 앞 다섯 글자만 쓴다(폼 · 매칭의 시각과 같은 모양).
 */
export async function fetchClubRecurring(clubId: string): Promise<ClubRecurring | null> {
    const supabase = await createClient()
    const { data } = await supabase.from('club_recurring_templates').select(RECURRING_COLUMNS).eq('club_id', clubId).maybeSingle()
    if (!data) return null
    return {
        id: data.id, clubId: data.club_id, weekday: data.weekday, startTime: data.start_time.slice(0, 5), durationMinutes: data.duration_minutes,
        matchType: data.match_type as MatchType, surface: data.surface as CourtSurface, courtName: data.court_name, courtNo: data.court_no,
        capacity: data.capacity, courtFee: data.court_fee, title: data.title, notes: data.notes,
    }
}
