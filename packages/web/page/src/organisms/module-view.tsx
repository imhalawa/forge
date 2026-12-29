import { Component, type ComponentType, type ReactNode, useEffect, useState } from 'react'

import { Empty } from '../atoms/empty'
import type { ViewProps } from '../domain/shell'
import { useShell } from '../hooks/use-shell'
import { shareWithModules } from '../ui/shared-globals'
import { PageHeader } from './page-header'

export type Module = { plugin: string; key: string; url?: string; styleUrl?: string }

const Rebuilt = () => <Empty title="Forge was rebuilt">Reload this page.</Empty>

class Boundary extends Component<{ children: ReactNode }, { problem?: string }> {
  state: { problem?: string } = {}
  static getDerivedStateFromError(error: unknown) {
    return { problem: error instanceof Error ? error.message : String(error) }
  }

  render() {
    const { problem } = this.state
    return problem ? <Empty title="This view failed">{problem}</Empty> : this.props.children
  }
}

const useStyle = (url?: string) => {
  useEffect(() => {
    if (!url) return
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: url })
    document.head.append(link)
    return () => link.remove()
  }, [url])
}

const useModule = (url: string) => {
  const [loaded, setLoaded] = useState<{ View?: ComponentType<ViewProps>; isFailed?: boolean }>({})
  useEffect(() => {
    shareWithModules()
    import(url).then(
      (module: { default: ComponentType<ViewProps> }) => setLoaded({ View: module.default }),
      () => setLoaded({ isFailed: true }),
    )
  }, [url])
  return loaded
}

type Props = { view: Module; address?: string; isPage?: boolean }

const Loaded = ({ view, address, isPage }: Props) => {
  const shell = useShell(view.plugin, view.key)
  const { View, isFailed } = useModule(view.url!)
  useStyle(view.styleUrl)

  return (
    <div className="module-view" data-page={isPage || undefined}>
      {isPage && <PageHeader view={view.key} />}
      {isFailed && <Rebuilt />}
      {View && <Boundary><View shell={shell} address={address} /></Boundary>}
    </div>
  )
}

export const ModuleView = (props: Props) =>
  <Loaded key={`${props.view.url} ${props.address ?? ''}`} {...props} />
