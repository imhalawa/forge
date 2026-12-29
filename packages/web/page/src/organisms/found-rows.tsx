import type { Found } from '../domain/find'

type Props = { found: Found[]; onOpen: (address: string) => void }

export const FoundRows = ({ found, onOpen }: Props) => found.map(({ plugin, pluginName, roots }) => (
  <section key={plugin} className="found">
    <h2>{pluginName}</h2>
    {roots.map(({ address, node }) => (
      <button key={address} type="button" className="choice" onClick={() => onOpen(address)}>
        <span className="choice-name wrap">{node.label}</span>
        {node.note && <span className="muted choice-more">{node.note}</span>}
      </button>
    ))}
  </section>
))
