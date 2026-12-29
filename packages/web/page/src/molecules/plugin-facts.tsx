import { Link } from '@fluentui/react-components'

import { addsOf, usesOf } from '../domain/manifest-facts'
import type { Manifest, SettingSchema } from '../domain/plugin'

type ListProps = { title: string; groups: ReturnType<typeof usesOf> }

const Listed = ({ title, groups }: ListProps) => groups.length > 0 && (
  <div className="uses">
    <span>{title}</span>
    <dl>
      {groups.map(({ label, names }) => (
        <div key={label} className="names">
          <dt className="muted">{label}</dt>
          {names.map(name => <dd key={name}><code>{name}</code></dd>)}
        </div>
      ))}
    </dl>
  </div>
)

type Props = { manifest: Manifest; settings?: SettingSchema; isBuiltIn?: boolean }

export const PluginFacts = ({ manifest, settings, isBuiltIn }: Props) => {
  const { description, author } = manifest

  return (
    <div className="facts">
      <p>{description}</p>
      {!isBuiltIn && (
        <p className="muted">
          Made by {author.url
            ? <Link href={author.url} target="_blank" rel="noreferrer">{author.name}</Link>
            : author.name}
        </p>
      )}
      <Listed title="Says it uses" groups={usesOf(manifest, settings)} />
      <Listed title="Adds" groups={addsOf(manifest.contributes)} />
    </div>
  )
}
