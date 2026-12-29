export type Tab = { key: string; title: string }

type Props = { tabs: Tab[]; chosen: string; onTab: (key: string) => void }

export const TabRow = ({ tabs, chosen, onTab }: Props) => (
  <header className="tabs">
    {tabs.map(({ key, title }) => (
      <button key={key} type="button" className="tab" aria-pressed={key === chosen} data-current={key === chosen}
        onClick={() => onTab(key)}>
        {title}
      </button>
    ))}
  </header>
)
