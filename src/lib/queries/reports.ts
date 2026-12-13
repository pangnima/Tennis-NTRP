import 'server-only'

import type { Report, ReportStatus } from '@/lib/community/report'
import { createClient } from '@/lib/supabase/server'

/** 신고 목록(관리자) — 관리자가 아니면 RPC가 거절해 null(화면은 404) */
export async function fetchReports(status: ReportStatus): Promise<Report[] | null> {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('admin_report_list', { p_status: status })
    if (error) return null
    return (Array.isArray(data) ? data : []) as unknown as Report[]
}
