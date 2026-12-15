import { describe, expect, it } from 'vitest'

import { withActorLabel } from './actor-label'

describe('withActorLabel', () => {
    const labels = new Map([['u1', '철수짱(김*수)']])

    it('행위자는 지금 라벨로, 호스트 실명은 뺀다', () => {
        const out = withActorLabel({ actorName: '김철수', hostName: '박영희', guestName: '손님' }, 'u1', labels)
        expect(out).toEqual({ actorName: '철수짱(김*수)', guestName: '손님' })
    })

    it('라벨을 모르면 스냅샷을 가린다', () => {
        expect(withActorLabel({ actorName: '김철수' }, 'u9', labels).actorName).toBe('김*수')
        expect(withActorLabel({ actorName: '김철수' }, null, labels).actorName).toBe('김*수')
    })

    it('행위자 이름이 없으면 그대로', () => {
        expect(withActorLabel({ claimedGuest: '손님' }, 'u1', labels)).toEqual({ claimedGuest: '손님' })
    })
})
