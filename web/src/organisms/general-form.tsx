import { Badge, Dropdown, Input, Label, Option } from '@fluentui/react-components'
import { CheckmarkCircleRegular, DismissCircleRegular, SaveRegular } from '@fluentui/react-icons'
import { useState } from 'react'

import { Tool } from '../atoms/tool'
import type { SectionProps } from '../library/settings'

const EDITORS: Record<string, string> = { vscode: 'Visual Studio Code', cursor: 'Cursor', zed: 'Zed', idea: 'IntelliJ IDEA', none: 'None' }
const CUSTOM = 'custom'

export const GeneralForm = ({ config, act }: SectionProps) => {
  const saved = config.settings.editor ?? 'vscode'
  const [editor, setEditor] = useState(saved)
  const isCustom = !(editor in EDITORS)
  return (
    <div className="form card">
      <div className="field"><Label size="small" id="editor-label">Editor that opens a change</Label>
        <Dropdown size="small" aria-labelledby="editor-label" value={EDITORS[editor] ?? 'Own command'} selectedOptions={[isCustom ? CUSTOM : editor]} onOptionSelect={(_event, data) => setEditor(data.optionValue === CUSTOM ? 'code {path}' : data.optionValue ?? editor)}>
          {Object.entries(EDITORS).map(([value, label]) => <Option key={value} value={value}>{label}</Option>)}
          <Option value={CUSTOM}>Own command</Option>
        </Dropdown>
        {isCustom && <Input size="small" aria-label="Command, with {path} where the folder goes" value={editor} onChange={(_event, data) => setEditor(data.value)} />}
        <Tool icon={<SaveRegular />} label="Save the editor" isMain isDisabled={editor === saved || (isCustom && !editor.includes('{path}'))} onPress={() => { void act('save-settings', { editor }) }} />
      </div>
      <div className="field"><span>Jira</span><span className="muted">{config.jiraSite ?? 'Not read yet. Forge finds it through the Jira connection of Claude.'}</span></div>
      {config.servers.map(({ server, token, isSet }) => (
        <div key={server} className="field"><span>{server}</span>
          <Badge size="large" appearance="tint" color={isSet ? 'success' : 'warning'} icon={isSet ? <CheckmarkCircleRegular /> : <DismissCircleRegular />}>{isSet ? 'Token found' : 'No token'}</Badge>
          <span className="muted">{isSet ? token : `Add ${token} under env in ~/.claude/settings.json`}</span>
        </div>
      ))}
      <div className="field"><span>Settings folder</span><span className="muted">{config.folder}</span></div>
    </div>
  )
}
