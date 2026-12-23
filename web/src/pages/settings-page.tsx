import { AlertRegular, ArrowLeftRegular, BranchRegular, DatabaseRegular, OptionsRegular, TextDescriptionRegular } from '@fluentui/react-icons'

import type { AppConfig } from '../../../types'
import { Tool } from '../atoms/tool'
import { useLive } from '../library/use-live'
import { ListRow } from '../molecules/list-row'
import { Notice } from '../molecules/notice'
import { GeneralForm } from '../organisms/general-form'
import { NotificationForm } from '../organisms/notification-form'
import { Pipelines } from '../organisms/pipelines'
import { StateWords } from '../organisms/state-words'
import { StoredData } from '../organisms/stored-data'
import { Columns } from './columns'

const SECTIONS = {
  general: { label: 'General', icon: OptionsRegular, organism: GeneralForm },
  notifications: { label: 'Notifications', icon: AlertRegular, organism: NotificationForm },
  pipelines: { label: 'Pipelines', icon: BranchRegular, organism: Pipelines },
  states: { label: 'State words', icon: TextDescriptionRegular, organism: StateWords },
  data: { label: 'Stored data', icon: DatabaseRegular, organism: StoredData },
}

export const SettingsPage = ({ name }: { name?: string }) => {
  const { value: config, problem, act } = useLive<AppConfig>('config', {}, 'once')
  const section = name && Object.hasOwn(SECTIONS, name) ? name as keyof typeof SECTIONS : 'general'
  const { label, organism: Section } = SECTIONS[section]
  return (
    <Columns
      label="Settings" isChosen={name !== undefined}
      list={Object.entries(SECTIONS).map(([value, { label: title, icon: Icon }]) => <ListRow key={value} href={`#/settings/${value}`} isShown={value === section} title={title} icon={<Icon fontSize={20} />} />)}
    >
      <header className="page-head">
        {name && <div className="back"><Tool icon={<ArrowLeftRegular />} label="All settings" onPress={() => { location.hash = '#/settings' }} /></div>}
        <h1>{label}</h1>
      </header>
      <Notice text={problem} />
      {config && <Section config={config} act={act} />}
    </Columns>
  )
}
