import { Empty } from '../atoms/empty'
import { PressButton } from '../atoms/press-button'

export type Failure = 'load' | 'rebuilt'

const SAID = { load: 'This view failed to load.', rebuilt: 'This view was switched off or rebuilt.' }

export const Failed = ({ failure }: { failure: Failure }) => (
  <Empty title="Reload this page">
    <p>{SAID[failure]}</p>
    <PressButton onPress={() => location.reload()}>Reload</PressButton>
  </Empty>
)
