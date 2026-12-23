import { Link } from '@fluentui/react-components'

import { usesOf } from '../library/manifest-facts'
import type { Manifest, SettingSchema } from '../library/types'

type Props = { manifest: Manifest; settings?: SettingSchema }

export const PluginFacts = ({ manifest, settings }: Props) => {
  const { description, author } = manifest
  const uses = usesOf(manifest, settings)

  return (
    <div className="facts">
      <p>{description}</p>
      <p className="muted">
        Made by {author.url
          ? <Link href={author.url} target="_blank" rel="noreferrer">{author.name}</Link>
          : author.name}
      </p>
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
