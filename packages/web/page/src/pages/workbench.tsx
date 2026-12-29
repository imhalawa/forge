import { type CSSProperties, useCallback, useEffect, useState } from 'react'
import { nestedUnder } from '../domain/nesting'
import { type NewWork, newWorkOf } from '../domain/new-work'
import { closesBottom, isOnAddress, placeAt } from '../domain/place'
import type { PluginOverview } from '../domain/plugin'
import { useAsked } from '../hooks/use-asked'
import { useChatChoice } from '../hooks/use-chat-choice'
import { useActiveWork } from '../hooks/use-active-work'
import { useShellActions } from '../hooks/use-shell-actions'
import { useContributions } from '../hooks/use-contributions'
import { useLeftSide } from '../hooks/use-left-side'
import { useContributed } from '../hooks/use-contributed'
import { CHAT, useRightPane } from '../hooks/use-right-pane'
import { RightPane } from '../organisms/right-pane'
import { activeAddressOf } from '../domain/contributions'
import { fallbackHash, homeIn, leadView, ribbonHash } from '../domain/module-views'
import { useHistory } from '../hooks/use-history'
import { useHost } from '../hooks/use-host'
import { useKept, useShared } from '../hooks/use-kept'
import { useMedia } from '../hooks/use-media'
import { useNotices } from '../hooks/use-notices'
import { useDesktopNotices } from '../hooks/use-desktop-notices'
import { NotificationBell } from '../organisms/notification-bell'
import { useTold } from '../hooks/use-told'
import { useOpenPages } from '../hooks/use-open-pages'
import { usePageLayout } from '../hooks/use-page-layout'
import { useRoute } from '../hooks/use-route'
import { useSessions } from '../hooks/use-sessions'
import { useSwitchKeys } from '../hooks/use-switch-keys'
import { ChatDock } from '../molecules/chat-dock'
import { Confirm } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { BottomPanel } from '../organisms/bottom-panel'
import { OutlinePage } from '../organisms/outline'
import { PageTabs } from '../organisms/page-tabs'
import { ShellHost } from '../organisms/shell-host'
import { PaneDivider } from '../atoms/pane-divider'
import { sideSizes, useLeftPane, usePane } from '../hooks/use-pane'
import { PlacesBar } from '../organisms/places-bar'
import { StatusBar } from '../organisms/status-bar'
import { Switcher, type SwitcherMode } from '../organisms/switcher'
import { LeftPane } from '../organisms/left-pane'
import { Toolbar } from '../organisms/toolbar'
import { Widget } from '../organisms/widget'
import { PlaceContent } from './place-content'

const CHAT_WIDTH = 420
const NO_PLUGINS: PluginOverview[] = []
const STACKED = '(max-width: 1099px)'
type Switching = { mode: SwitcherMode; kind?: NewWork }

export const Workbench = () => {
  const route = useRoute()
  const asked = useAsked<PluginOverview[]>('plugins.list')
  const plugins = asked.value ?? NO_PLUGINS
  const added = useContributions(plugins)
  const notices = useNotices(added.announce)
  const events = useHistory(added.announce)

  const { links, sessions, everyone, isRead: areSessionsRead } = useSessions()
  const place = placeAt(route, added.views)
  const active = useActiveWork(place)
  const { pages, close } = useOpenPages(place.page)

  const [isBottomShown, setIsBottomShown] = useKept('bottom-shown', true)
  const [isModuleBottomShown, setIsModuleBottomShown] = useShared('module-bottom-shown', false)
  const [tab, setTab] = useShared<string | undefined>('bottom-tab', undefined)
  const [switching, setSwitching] = useState<Switching>()
  const [isChatOpen, setIsChatOpen] = useShared('chat-open', false)
  const chatPane = usePane('chat', CHAT_WIDTH)
  const treePane = useLeftPane()
  const [docked, setDocked] = useState<HTMLElement | null>(null)
  const showChat = (isShown: boolean) => {
    setIsChatOpen(isShown)
    if (isShown) left.hide()
    if (isShown || (layout === 'page' && !isStacked)) chatPane.hide(!isShown)
  }
  const isStacked = useMedia(STACKED)
  const right = useRightPane(added.containers)
  const [answers, setAnswers] = useState(0)

  const isOnModulePage = isOnAddress(place)
  const hidesBottom = closesBottom(place)
  const layout = usePageLayout(isOnModulePage)
  const closeChat = () => setIsChatOpen(false)
  const left = useLeftSide({ route, place, added }, { layout, isStacked, onOpenOver: closeChat })
  const isChatOver = isStacked || layout !== 'page'
  const isChatShown = isChatOver ? isChatOpen : !chatPane.isHidden
  const { session, choices, ofTask, chat, pick } =
    useChatChoice(place, active, { sessions, everyone, links })
  const { chatSize, chatWidth, leftSize } = sideSizes(treePane, chatPane, {
    isLeftDocked: left.isDocked && layout === 'page',
    isChatDocked: layout === 'page' && !isStacked && !chatPane.isHidden,
    hasSession: session !== undefined || !areSessionsRead || right.container !== undefined,
  })
  const talk = (address: string, on?: string) => {
    pick(address, on)
    right.choose(CHAT)
    setSwitching(undefined)
    showChat(true)
  }
  const openRight = (key: string) => {
    right.choose(key)
    showChat(true)
  }
  const answer = (address: string) => {
    talk(address)
    setAnswers(count => count + 1)
  }
  const actions = useShellActions()
  const isBottomOpen = hidesBottom ? isModuleBottomShown : isBottomShown
  const showBottom = hidesBottom ? setIsModuleBottomShown : setIsBottomShown
  const showTab = (next: string) => {
    setTab(next)
    showBottom(true)
  }
  const find = useCallback(() => setSwitching({ mode: 'Everything' }), [])
  const start = () => setSwitching({ mode: 'Start new work' })
  useSwitchKeys(find)
  const paneStates = { left: left.isDocked, right: isChatShown, bottom: isBottomOpen }
  useHost({ talk: answer, startWork: start, Widget, Outline: OutlinePage, panes: paneStates })
  const told = useTold(events)
  const isAgent = (address: string) => everyone.some(one => one.address === address)
  useDesktopNotices(notices, address => (address && isAgent(address) ? talk(address) : undefined))
  const { rows, top, reveal, needs } = useContributed(added, {
    current: place.current, address: activeAddressOf(route, place, active), onChat: answer,
  }, { left: left.show, right: openRight, bottom: showTab })
  const contained = left.container && { container: left.container, ...rows }
  const home = homeIn(added.views)
  const lead = leadView(added.ribbon, added.views)
  const fallback = fallbackHash(place.current, asked.value !== undefined, home !== undefined,
    lead && ribbonHash(lead, lead.key, pages))
  useEffect(() => {
    if (fallback) location.replace(fallback)
  }, [fallback])

  return (
    <div className="bench" data-tree={left.isShown} data-left={left.isOver || undefined} data-chat={isChatOpen}
      data-chat-hidden={(layout === 'page' && chatPane.isHidden) || undefined}
      style={{ '--chat-width': `${chatWidth}px`, '--tree-width': `${leftSize.width}px` } as CSSProperties}
      data-module-page={isOnModulePage || undefined} data-layout={layout === 'page' ? undefined : layout}>
      <Toolbar onSwitch={find} actions={added.topActions} onRun={top.onRun} panels={{
        left: left.toggle,
        bottom: { isShown: isBottomOpen, flip: showBottom },
        right: { isShown: isChatShown, flip: showChat },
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
            <ProblemNotice problem={actions.failure ?? top.problem} />
          </div>
          <PlaceContent route={route} place={place} views={added.views} asked={asked}
            dock={left.dock ? docked : undefined} />
        </div>
      </div>
      <BottomPanel tab={tab} usual={active ? 'Agents' : 'Activity'} views={added.views} rows={rows}
        isShown={isBottomOpen}
        agents={nestedUnder(ofTask, everyone)} chat={session} steps={chat.steps} told={told}
        isToldRead={areSessionsRead} onTab={showTab}
        onChat={talk} />
      <RightPane right={right} contained={rows} asked={answers} sessions={choices}
        everyone={everyone} session={session} chat={chat} isBusy={actions.isBusy} press={actions.press}
        onPick={talk} onStart={start} isOnAddress={isOnModulePage}
        onClose={isChatOver ? () => showChat(false) : undefined} />
      {layout === 'page' && !chatPane.isHidden && (session || right.container)
        && <PaneDivider pane={chatSize} edge="left" label="Width of the chat" />}
      <StatusBar plugins={plugins} problem={asked.problem} sessions={sessions}
        bell={<NotificationBell notices={notices} canOpen={isAgent} onOpen={talk} />}
        waiting={needs.rows.length} onAgents={() => showTab('Agents')} items={added.status}
        onReveal={reveal} />
      <ChatDock name={session?.node.label} onOpen={() => { right.choose(CHAT); showChat(true) }} />
      {switching && (
        <Switcher {...switching} sessions={sessions} kinds={newWorkOf(added.newWork, plugins)}
          searches={added.search}
          onMode={mode => setSwitching({ mode })} onKind={kind => setSwitching({ ...switching, kind })} onChat={talk}
          onClose={() => setSwitching(undefined)} />
      )}
      <Confirm question={actions.question} onClose={actions.close} />
      <ShellHost />
    </div>
  )
}
