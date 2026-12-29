import { Component, type ComponentType, type ReactNode, useEffect, useState } from 'react'

import { Empty } from '../atoms/empty'
import { PressButton } from '../atoms/press-button'
import { titleKey } from '../domain/module-views'
import type { HeaderAction, ViewProps } from '../domain/shell'
import { loadedUrls } from '../domain/shell-stores'
import { useShell } from '../hooks/use-shell'
import { shareWithModules } from '../ui/shared-globals'
import { PageHeader } from './page-header'

export type Module = { plugin: string; key: string; url?: string; styleUrl?: string; pages?: string[] }

const Rebuilt = () => (
  <Empty title="Reload this page">
    <p>This view was switched off or rebuilt.</p>
    <PressButton onPress={() => location.reload()}>Reload</PressButton>
  </Empty>
)

const fileOf = (url: string): string => url.slice(url.lastIndexOf('/') + 1).split('?')[0]!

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
    document.head.insertBefore(link, document.head.querySelector('style[data-make-styles-bucket]'))
    return () => link.remove()
  }, [url])
}

const useModule = (plugin: string, url: string) => {
  const [loaded, setLoaded] = useState<{ View?: ComponentType<ViewProps>; isFailed?: boolean }>({})
  useEffect(() => {
    const file = `${plugin}/${fileOf(url)}`
    const first = loadedUrls.get(file)
    if (first && first !== url) return setLoaded({ isFailed: true })
    loadedUrls.set(file, url)
    shareWithModules()
    import(url).then(
      (module: { default: ComponentType<ViewProps> }) => setLoaded({ View: module.default }),
      () => setLoaded({ isFailed: true }),
    )
  }, [url])
  return loaded
}

type Props = { view: Module; address?: string; item?: string; isPage?: boolean; extra?: HeaderAction }

const Loaded = ({ view, address, item, isPage, extra }: Props) => {
  const shell = useShell(view.plugin, view.key, titleKey(view.key, address))
  const { View, isFailed } = useModule(view.plugin, view.url!)
  useStyle(view.styleUrl)

  return (
    <div className="module-view" data-page={isPage || undefined}>
      {isPage && <PageHeader view={view.key} extra={extra} />}
      {isFailed && <Rebuilt />}
      {View && <Boundary><View shell={shell} address={address} item={item} /></Boundary>}
    </div>
  )
}

export const ModuleView = (props: Props) => {
  const { view, address, isPage } = props
  if (!view.url) return <Rebuilt />
  const isOfAddress = isPage || view.pages !== undefined
  return <Loaded key={`${view.url} ${isOfAddress ? address ?? '' : ''}`} {...props} />
}
