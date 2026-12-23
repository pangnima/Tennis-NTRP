'use client'

import { useId, useState, useTransition } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { fieldMessageClass } from '@/components/common/field-class'
import { toggleStatsHiddenAction } from '@/lib/actions/profile'
import { reachable } from '@/lib/feedback/reachable'

type Props = {
    hidden: boolean
}

export function StatsPrivacyToggle({ hidden }: Props) {
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const id = useId()

    // 스위치 ON = 공개(hidden=false), OFF = 비공개(hidden=true). 실패하면 스위치는 제자리로 돌아오고 까닭을 말한다
    function handleChange(checked: boolean) {
        setError(null)
        startTransition(async () => {
            const result = await reachable(() => toggleStatsHiddenAction(checked === false))
            setError(result.error)
        })
    }

    return (
        <div className="flex shrink-0 flex-col items-end gap-1">
        <div className="inline-flex shrink-0 items-center gap-2 rounded-full border border-border bg-card px-2.5 py-1">
            <label
                htmlFor={id}
                className={`inline-flex items-center gap-1 text-caption transition-colors ${
                    hidden ? 'text-spot' : 'text-muted-foreground'
                }`}
            >
                {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {hidden ? '비공개' : '공개'}
            </label>
            <Switch
                id={id}
                size="default"
                checked={!hidden}
                onCheckedChange={handleChange}
                disabled={isPending}
            />
        </div>
        {error && <p role="alert" className={fieldMessageClass('destructive')}>{error}</p>}
        </div>
    )
}
