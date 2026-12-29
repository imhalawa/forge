import { type CSSProperties, useCallback, useEffect, useState } from 'react'
import { type NewWork, newWorkOf } from '../domain/new-work'
import { closesBottom, isOnAddress, placeAt } from '../domain/place'
import type { PluginOverview } from '../domain/plugin'
import { useAsked } from '../hooks/use-asked'
import { useChatPane } from '../hooks/use-chat-pane'
import { useActiveWork } from '../hooks/use-active-work'
import { useContributions } from '../hooks/use-contributions'
import { useLeftSide } from '../hooks/use-left-side'
import { useContributed } from '../hooks/use-contributed'
import { RightPane } from '../organisms/right-pane'
import { activeAddressOf } from '../domain/contributions'
import { fallbackHash, homeIn, leadView, ribbonHash } from '../domain/module-views'
import { useHistory } from '../hooks/use-history'
import { useHost } from '../hooks/use-host'
import { useKept, useShared } from '../hooks/use-kept'
import { useMedia } from '../hooks/use-media'
import { useNotices } from '../hooks/use-notices'
import { useOpenAddress } from '../hooks/use-open-address'
import { useDesktopNotices } from '../hooks/use-desktop-notices'
import { NotificationBell } from '../organisms/notification-bell'
import { useTold } from '../hooks/use-told'
import { useOpenPages } from '../hooks/use-open-pages'
import { usePageLayout } from '../hooks/use-page-layout'
import { useRoute } from '../hooks/use-route'
import { useSessions } from '../hooks/use-sessions'
import { useSwitchKeys } from '../hooks/use-switch-keys'
import { ChatDock } from '../molecules/chat-dock'
import { ProblemNotice } from '../molecules/problem-notice'
import { BottomPanel } from '../organisms/bottom-panel'
import { OutlinePage } from '../organisms/outline'
import { PageTabs } from '../organisms/page-tabs'
import { ShellHost } from '../organisms/shell-host'
import { PaneDivider } from '../atoms/pane-divider'
import { sideSizes, useLeftPane } from '../hooks/use-pane'
import { PlacesBar } from '../organisms/places-bar'
import { StatusBar } from '../organisms/status-bar'
import { Switcher, type SwitcherMode } from '../organisms/switcher'
import { LeftPane } from '../organisms/left-pane'
import { Toolbar } from '../organisms/toolbar'
import { Widget } from '../organisms/widget'
import { PlaceContent } from './place-content'

const NO_PLUGINS: PluginOverview[] = []
const STACKED = '(max-width: 1100px)'
type Switching = { mode: SwitcherMode; kind?: NewWork }

export const Workbench = () => {
  const route = useRoute()
  const asked = useAsked<PluginOverview[]>('plugins.list')
  const plugins = asked.value ?? NO_PLUGINS
  const added = useContributions(plugins)
  const { notices, fresh, ...reading } = useNotices(added.announce)
  const events = useHistory(added.announce)

  const { sessions, everyone, isRead: areSessionsRead } = useSessions()
  const place = placeAt(route, added.views)
  const active = useActiveWork(place)
  const { pages, close } = useOpenPages(place.page)

  const [isBottomShown, setIsBottomShown] = useKept('bottom-shown', true)
  const [isModuleBottomShown, setIsModuleBottomShown] = useShared('module-bottom-shown', false)
  const [tab, setTab] = useShared<string | undefined>('bottom-tab', undefined)
  const [switching, setSwitching] = useState<Switching>()
  const treePane = useLeftPane()
  const [docked, setDocked] = useState<HTMLElement | null>(null)
  const isStacked = useMedia(STACKED)

  const isOnModulePage = isOnAddress(place)
  const hidesBottom = closesBottom(place)
  const layout = usePageLayout(isOnModulePage)
  const ownAddress = isOnModulePage ? place.address : undefined
  const address = activeAddressOf(route, place, active)
  const chat = useChatPane(added, {
    layout, scope: ownAddress ?? active?.scope, address, isRead: asked.value !== undefined,
  }, { onShown: () => left.hide(), onTalk: () => setSwitching(undefined) })
  const left = useLeftSide({ route, place, added }, { layout, isStacked, onOpenOver: chat.close })
  const { chatSize, chatWidth, leftSize } = sideSizes(treePane, chat.pane, {
    isLeftDocked: left.isDocked && layout === 'page',
    isChatDocked: chat.isDocked,
    hasSession: !chat.isSlim,
    isWide: isOnModulePage,
  })
  const answer = (wanted: string) => chat.talk(wanted, Date.now())
  const isBottomOpen = hidesBottom ? isModuleBottomShown : isBottomShown
  const showBottom = hidesBottom ? setIsModuleBottomShown : setIsBottomShown
  const showTab = (next: string) => {
    setTab(next)
    showBottom(true)
  }
  const find = useCallback(() => setSwitching({ mode: 'Everything' }), [])
  const start = () => setSwitching({ mode: 'Start new work' })
  useSwitchKeys(find)
  const paneStates = { left: left.isDocked, right: chat.isShown, bottom: isBottomOpen }
  const told = useTold(events)
  const isAgent = (wanted: string) => chat.canTalk(wanted) && everyone.some(one => one.address === wanted)
  const openAddress = useOpenAddress(chat.talk)
  useDesktopNotices(fresh, wanted => (wanted ? openAddress(wanted) : undefined))
  const { rows, top, reveal, needs } = useContributed(added, {
    current: place.current, address, onChat: answer,
  }, { left: left.show, right: chat.openContainer, bottom: showTab })
  useHost({
    talk: answer, reveal, startWork: start, Widget, Outline: OutlinePage, panes: paneStates,
    active: { address: ownAddress, work: active },
  })
  const firstBottom = added.views.find(view => view.where === 'bottom')?.key ?? 'Activity'
  const contained = left.container && { container: left.container, ...rows }
  const home = homeIn(added.views)
  const lead = leadView(added.ribbon, added.views)
  const fallback = fallbackHash(place.current, asked.value !== undefined, home !== undefined,
    lead && ribbonHash(lead, lead.key, pages))
  useEffect(() => {
    if (fallback) location.replace(fallback)
  }, [fallback])

  return (
    <div className="bench" data-tree={left.isShown} data-left={left.isOver || undefined} data-chat={chat.isOpen}
      data-chat-hidden={(layout === 'page' && (chat.pane.isHidden || chat.isMissing)) || undefined}
      style={{ '--chat-width': `${chatWidth}px`, '--tree-width': `${leftSize.width}px` } as CSSProperties}
      data-module-page={isOnModulePage || undefined} data-layout={layout === 'page' ? undefined : layout}>
      <Toolbar onSwitch={find} actions={added.topActions} onRun={top.onRun}
        themes={{ themes: added.themes, plugins, isRead: asked.value !== undefined }} panels={{
        left: left.toggle,
        bottom: { isShown: isBottomOpen, flip: showBottom },
        right: chat.isMissing ? undefined : { isShown: chat.isShown, flip: chat.show },
      }} />
      <PlacesBar current={place.current} ribbon={added.ribbon} views={added.views} pages={pages} onContainer={left.show}
        shown={left.ribbonShown} home={home} />
      {left.isShown
        && (
          <LeftPane pane={leftSize} dock={left.dock} onClose={left.close} onDock={setDocked} contained={contained} />
        )}
      <div className="editor">
        <PageTabs pages={pages} current={place.page?.hash} onClose={close} />
        <div className="pane">
          <div className="problems">
            <ProblemNotice problem={asked.problem} />
            <ProblemNotice problem={top.problem} />
          </div>
          <PlaceContent route={route} place={place} views={added.views} asked={asked}
            dock={left.dock ? docked : undefined} />
        </div>
      </div>
      <BottomPanel tab={tab} isWorking={active !== undefined} views={added.views} rows={rows}
        isShown={isBottomOpen} told={told} isToldRead={areSessionsRead} onTab={showTab} />
      <RightPane right={chat.right} contained={rows} onClose={chat.isOver ? () => chat.show(false) : undefined} />
      {layout === 'page' && !chat.pane.isHidden && !chat.isSlim && !chat.isMissing
        && <PaneDivider pane={chatSize} edge="left" label="Width of the chat" />}
      <StatusBar plugins={plugins} problem={asked.problem}
        bell={<NotificationBell notices={notices} {...reading} onOpen={openAddress} />}
        waiting={needs.rows.length} onWaiting={() => showTab(firstBottom)} items={added.status}
        onReveal={reveal} />
      {!chat.isMissing && <ChatDock name={chat.name} onOpen={chat.openLead} />}
      {switching && (
        <Switcher {...switching} sessions={sessions} kinds={newWorkOf(added.newWork, plugins)}
          searches={added.search} onMode={mode => setSwitching({ mode })}
          onKind={kind => setSwitching({ ...switching, kind })} onChat={chat.talk}
          onClose={() => setSwitching(undefined)} />
      )}
      <ShellHost />
    </div>
  )
}
