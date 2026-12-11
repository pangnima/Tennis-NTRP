import { describe, expect, it } from 'vitest'

import { FIELD_LABEL, FIELD_SELECT_TRIGGER, fieldClass, fieldMessageClass } from '@/components/common/field-class'

import { EMPTY_BLOCK, TYPO } from './tokens'

const BANNED_SIZE = /\btext-(xs|sm|base|lg|xl|\dxl|\[[^\]]+\])\b/

describe('TYPO 시맨틱 타이포 토큰', () => {
    it('Tailwind 기본 사이즈·임의값 클래스를 쓰지 않는다', () => {
        const all = [
            ...Object.values(TYPO),
            fieldClass(),
            fieldClass({ multiline: true }),
            FIELD_LABEL,
            FIELD_SELECT_TRIGGER,
            fieldMessageClass(),
            EMPTY_BLOCK,
        ]
        for (const value of all) expect(value).not.toMatch(BANNED_SIZE)
    })

    it('폼 칸은 Body1 16px(text-body)로 iOS 줌을 방지한다', () => {
        expect(fieldClass()).toMatch(/\btext-body\b/)
        expect(fieldClass({ size: 'md' })).toMatch(/\btext-body\b/)
        expect(FIELD_SELECT_TRIGGER).toMatch(/\btext-body\b/)
    })
})
