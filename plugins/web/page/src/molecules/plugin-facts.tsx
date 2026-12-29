import { Link } from '@fluentui/react-components'

import { usesOf } from '../domain/manifest-facts'
import type { Manifest, SettingSchema } from '../domain/plugin'

type Props = { manifest: Manifest; settings?: SettingSchema; isBuiltIn?: boolean }

export const PluginFacts = ({ manifest, settings, isBuiltIn }: Props) => {
  const { description, author } = manifest
  const uses = usesOf(manifest, settings)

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
      {uses.length > 0 && (
        <div className="uses">
          <span>Says it uses</span>
          <dl>
            {uses.map(({ label, names }) => (
              <div key={label} className="names">
                <dt className="muted">{label}</dt>
                {names.map(name => <dd key={name}><code>{name}</code></dd>)}
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  )
}
