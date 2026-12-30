import type { Session } from '@imhalawa/forge-sdk/work/session'

type Choice = { session?: Session; choices: Session[]; scope?: string }
type Held = { session: Session; picked?: string }

export const createHolding = (hasDraft: (address: string) => boolean) => {
  const byScope = new Map<string | undefined, Held>()

  return <Given extends Choice>(choice: Given, everyone: Session[], picked?: string): Given => {
    const held = byScope.get(choice.scope)
    const isMissing = !choice.session || !everyone.some(one => one.address === held?.session.address)
    const isKept = held !== undefined && isMissing && held.picked === picked && hasDraft(held.session.address)
    if (!isKept) {
      if (choice.session) byScope.set(choice.scope, { session: choice.session, picked })
      return choice
    }
    const { address } = held.session
    const session = everyone.find(one => one.address === address) ?? held.session
    const isListed = choice.choices.some(one => one.address === address)
    return { ...choice, session, choices: isListed ? choice.choices : [session, ...choice.choices] }
  }
}
