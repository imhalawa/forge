import { type ComponentType, useEffect, useState } from 'react'

import { Empty } from '../atoms/empty'
import { PressButton } from '../atoms/press-button'
import { titleKey } from '../domain/module-views'
import type { HeaderAction, ViewProps } from '../domain/shell'
import { loadedUrls } from '../domain/shell-stores'
import { useShell } from '../hooks/use-shell'
import { shareWithModules } from '../ui/shared-globals'
import { Boundary, Header } from './boundary'

export type Module = { plugin: string; key: string; url?: string; styleUrl?: string; pages?: string[] }

const Rebuilt = () => (
  <Empty title="Reload this page">
    <p>This view was switched off or rebuilt.</p>
    <PressButton onPress={() => location.reload()}>Reload</PressButton>
  </Empty>
)

const fileOf = (url: string): string => url.slice(url.lastIndexOf('/') + 1).split('?')[0]!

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
      {isPage && <Header view={view.key} extra={extra} />}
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
