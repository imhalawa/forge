import { SettingsRegular } from '@fluentui/react-icons'

import { FORGE_ID } from '../domain/plugin-list'
import { SettingsForm } from './settings-form'

export const ForgeCard = () => (
  <article className="island plugin">
    <header className="bar">
      <SettingsRegular fontSize={20} aria-hidden="true" />
      <span className="bar plugin-name">
        <h2>Forge</h2>
      </span>
    </header>
    <SettingsForm plugin={FORGE_ID} />
  </article>
)
