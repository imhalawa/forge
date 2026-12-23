import { Link } from '@fluentui/react-components'

import { usesOf } from '../library/manifest-facts'
import type { Manifest } from '../library/types'

export const PluginFacts = ({ manifest }: { manifest: Manifest }) => {
  const { description, author } = manifest
  const uses = usesOf(manifest)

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
