import { Dropdown, Field, Input, Option, Switch, Textarea } from '@fluentui/react-components'

import { type FieldSchema, kindOf } from '../domain/settings-fields'

type Props = {
  name: string
  schema: FieldSchema
  value: string | boolean
  onChange: (value: string | boolean) => void
  isFirst?: boolean
}

const HINTS = {
  secret: 'The name of an environment variable that holds the secret, never the secret itself.',
  json: 'Written as JSON.',
}

export const SettingField = ({ name, schema, value, onChange, isFirst }: Props) => {
  const kind = kindOf(schema)
  const label = schema.title ?? name
  const text = String(value)
  const extra = kind === 'secret' || kind === 'json' ? HINTS[kind] : undefined
  const hint = [schema.description, extra].filter(Boolean).join(' ') || undefined

  if (kind === 'flag') {
    return (
      <Field label={label} hint={hint}>
        <Switch checked={value === true} label={value === true ? 'Yes' : 'No'}
          onChange={(_event, data) => onChange(data.checked)} />
      </Field>
    )
  }
  return (
    <Field label={label} hint={hint}>
      {kind === 'choice' ? (
        <Dropdown value={text} selectedOptions={[text]}
          onOptionSelect={(_event, data) => onChange(data.optionValue ?? '')}>
          {schema.enum?.map(choice => <Option key={String(choice)} value={String(choice)}>{String(choice)}</Option>)}
        </Dropdown>
      ) : kind === 'json' || kind === 'long' ? (
        <Textarea className={kind === 'json' ? 'code' : undefined} value={text} rows={5} resize="vertical"
          autoFocus={isFirst} onChange={(_event, data) => onChange(data.value)} />
      ) : (
        <Input value={text} type={kind === 'number' ? 'number' : 'text'} autoFocus={isFirst}
          onChange={(_event, data) => onChange(data.value)} />
      )}
    </Field>
  )
}
