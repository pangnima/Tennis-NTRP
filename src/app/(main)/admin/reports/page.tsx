import { notFound } from 'next/navigation'

import { ReportRow } from '@/components/admin/report-row'
import { EmptyState } from '@/components/common/empty-state'
import { LinkTabs } from '@/components/common/link-tabs'
import { PageContainer } from '@/components/common/page-container'
import { PageHeader } from '@/components/common/page-header'
import { parseReportStatus, REPORT_STATUS_LABEL, REPORT_STATUSES } from '@/lib/community/report'
import { LIST_CARD } from '@/lib/design/tokens'
import { fetchReports } from '@/lib/queries/reports'

export const metadata = { title: '신고 관리', robots: { index: false } }

type Props = { searchParams: Promise<{ status?: string }> }

const TABS = REPORT_STATUSES.map((s) => ({ key: s, label: REPORT_STATUS_LABEL[s], href: s === 'open' ? '/admin/reports' : `/admin/reports?status=${s}` }))

/**
 * 신고 관리(0128, **관리자 전용**) — 탭 셋: 새 신고 · 숨김 · 문제없음. 줄마다 신고한 순간의 글자와 처리 버튼.
 * 관리자 판정은 RPC가 한다 — 관리자가 아니면 재료가 오지 않아 404(미들웨어가 먼저 막는다). 메뉴에는 없고 「내 정보」의 관리자 줄에서 들어온다.
 */
export default async function AdminReportsPage({ searchParams }: Props) {
    const status = parseReportStatus((await searchParams).status)
    const reports = await fetchReports(status)
    if (!reports) notFound()

    return (
        <PageContainer>
            <PageHeader
                title="신고 관리"
                description="회원이 신고한 글·댓글·쪽지·클럽입니다. 숨기면 쓴 사람(클럽은 클럽 회원) 말고는 볼 수 없고, 언제든 되돌릴 수 있습니다"
            />
            <LinkTabs items={TABS} activeKey={status} ariaLabel="신고 상태" />
            {reports.length === 0
                ? <EmptyState size="md" title={status === 'open' ? '새 신고가 없습니다' : '해당하는 신고가 없습니다'} />
                : <ul className={LIST_CARD}>{reports.map((r) => <ReportRow key={r.id} report={r} />)}</ul>}
        </PageContainer>
    )
}
