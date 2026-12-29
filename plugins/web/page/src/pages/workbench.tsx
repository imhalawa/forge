import { ChatRegular } from '@fluentui/react-icons'
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from 'react'

import { mergedEachWeek, type Told } from '../domain/history'
import { homeFirst, HOME_VIEW, viewTabs } from '../domain/manifest-facts'
import { titleIn } from '../domain/item-name'
import { nestedUnder } from '../domain/nesting'
import { type NewWork, newWorkFrom } from '../domain/new-work'
import { placeAt } from '../domain/place'
import type { PluginOverview } from '../domain/plugin'
import { sessionsFor } from '../domain/session'
import { addressesIn, everyItem } from '../domain/work-item'
import { useActions } from '../hooks/use-actions'
import { useAsked } from '../hooks/use-asked'
import { useChat } from '../hooks/use-chat'
import { useHistory } from '../hooks/use-history'
import { useKept } from '../hooks/use-kept'
import { useMedia } from '../hooks/use-media'
import { useNotices } from '../hooks/use-notices'
import { Toasts } from '../organisms/toasts'
import { useTold } from '../hooks/use-told'
import { useOpenPages } from '../hooks/use-open-pages'
import { REVIEW_QUERY } from '../domain/plugin-needs'
import type { Review } from '../domain/review'
import { useReviewLayout } from '../hooks/use-review-layout'
import { useRoute } from '../hooks/use-route'
import { useSessions } from '../hooks/use-sessions'
import { useSwitchKeys } from '../hooks/use-switch-keys'
import { useWork } from '../hooks/use-work'
import { Confirm } from '../molecules/confirm'
import { ProblemNotice } from '../molecules/problem-notice'
import { BottomPanel, type BottomTab } from '../organisms/bottom-panel'
import { ChatPane } from '../organisms/chat-pane'
import { PageTabs } from '../organisms/page-tabs'
import { PaneDivider } from '../atoms/pane-divider'
import { usePane } from '../hooks/use-pane'
import { PlacesBar } from '../organisms/places-bar'
import { StatusBar } from '../organisms/status-bar'
import { Switcher, type SwitcherMode } from '../organisms/switcher'
import { TaskTree } from '../organisms/task-tree'
import { Toolbar } from '../organisms/toolbar'
import { HomePage } from './home-page'
import { PlaceContent } from './place-content'

const CHAT_WIDTH = 420
const TREE_WIDTH = 320
const NO_PLUGINS: PluginOverview[] = []
const STACKED = '(max-width: 1099px)'

type Switching = { mode: SwitcherMode; kind?: NewWork }

export const Workbench = () => {
  const route = useRoute()
  const notices = useNotices()
  const events = useHistory()
  const asked = useAsked<PluginOverview[]>('plugins.list')
  const plugins = asked.value ?? NO_PLUGINS
  const views = useMemo(() => homeFirst(viewTabs(plugins)), [plugins])
  const hasView = asked.value === undefined || views.some(view => view.address === HOME_VIEW)

  const { links, sessions, everyone, isRead: areSessionsRead } = useSessions()
  const work = useWork(asked.value && hasView ? HOME_VIEW : undefined, sessions, links)
  const { tasks } = work
  const place = placeAt(route, tasks, views)
  const { task, part } = place
  const { pages, close } = useOpenPages(place.page)

  const [isTreeShown, setIsTreeShown] = useKept('tree-shown', true)
  const [isBottomShown, setIsBottomShown] = useKept('bottom-shown', true)
  const [isReviewBottomShown, setIsReviewBottomShown] = useState(false)
  const [tab, setTab] = useState<BottomTab>()
  const [switching, setSwitching] = useState<Switching>()
  const [isChatOpen, setIsChatOpen] = useState(false)
  const chatPane = usePane('chat', CHAT_WIDTH)
  const treePane = usePane('tree', TREE_WIDTH)
  const showChat = (isShown: boolean) => {
    setIsChatOpen(isShown)
    if (isShown || (layout === 'page' && !isStacked)) chatPane.hide(!isShown)
  }
  const isStacked = useMedia(STACKED)
  const [answers, setAnswers] = useState(0)
  const [picked, setPicked] = useState<{ on?: string; address: string }>()

  const sessionsOf = (addresses: string[]) => sessionsFor(sessions, links, addresses)
  const agentsOf = (addresses: string[]) => nestedUnder(sessionsOf(addresses), everyone)
  const isReviewing = place.current === 'review'
  const { layout, toggle } = useReviewLayout(isReviewing)
  const builders = isReviewing ? sessionsOf([route.name ?? '']) : []
  const inScope = task ? sessionsOf(addressesIn(task)) : sessions.filter(session => !session.isGone)
  const ofTask = isReviewing ? builders : inScope
  const scope = isReviewing ? route.name : part?.id
  const ofPart = part ? sessionsOf(addressesIn(part)) : []
  const chosen = picked && picked.on === scope ? picked.address : undefined
  const reviewed = useAsked<Review>(isReviewing ? 'request' : undefined, { name: REVIEW_QUERY, address: route.name })
  const attached = everyone.find(({ address }) => address === reviewed.value?.session)
  const usual = isReviewing ? attached ?? builders[0] : ofPart[0] ?? ofTask[0]
  const session = everyone.find(({ address }) => address === chosen) ?? usual
  const isListed = ofTask.some(({ address }) => address === session?.address)
  const choices = session && !isListed ? [session, ...ofTask] : ofTask
  const chat = useChat(session?.address, session?.isSubAgent)

  const talk = (address: string, on = scope) => {
    setPicked({ on, address })
    setSwitching(undefined)
    showChat(true)
  }
  const answer = (address: string) => {
    talk(address)
    setAnswers(count => count + 1)
  }
  const actions = useActions(work.reload, address => answer(address))
  const isBottomOpen = isReviewing ? isReviewBottomShown : isBottomShown
  const showBottom = isReviewing ? setIsReviewBottomShown : setIsBottomShown
  const showTab = (next: BottomTab) => {
    setTab(next)
    showBottom(true)
  }
  const find = useCallback(() => setSwitching({ mode: 'Everything' }), [])
  const start = () => setSwitching({ mode: 'Start new work' })
  useSwitchKeys(find)

  const items = useMemo(() => tasks.flatMap(everyItem), [tasks])
  const { told, announcements } = useTold(events, items, sessions)
  const openAnnounced = ({ address }: Told) => {
    if (everyone.some(one => one.address === address)) return talk(address!)
    location.hash = '#/notices'
  }

  useEffect(() => {
    document.title = notices.length > 0 ? `(${notices.length}) Forge` : 'Forge'
  }, [notices.length])

  const taskTitle = task ? titleIn(task.node.label) : 'Go to a task'
  const lastWork = pages.findLast(page => page.icon === 'work')?.hash ?? '#/work'

  return (
    <div className="bench" data-tree={isTreeShown && !isReviewing} data-chat={isChatOpen}
      data-chat-hidden={(layout === 'page' && chatPane.isHidden) || undefined}
      style={{
        '--chat-width': session || !areSessionsRead ? `min(${chatPane.width}px, 45vw)` : '220px', '--tree-width': `min(${treePane.width}px, 28vw)`,
      } as CSSProperties}
      data-review={isReviewing || undefined} data-layout={layout === 'page' ? undefined : layout}>
      <Toasts announcements={announcements} onOpen={openAnnounced} />
      <Toolbar title={taskTitle} sessions={sessions} onSwitch={find} onStart={start}
        onAgents={() => showTab('Agents')} />
      <PlacesBar current={place.current} views={views.filter(view => view.address !== HOME_VIEW)}
        workHash={lastWork} newsAmount={notices.length} />
      {isTreeShown && !isReviewing && (
        <TaskTree tasks={tasks} agentsOf={agentsOf} task={task?.address} part={part?.id}
          onChat={talk} onHide={() => setIsTreeShown(false)} />
      )}
      {isTreeShown && !isReviewing && <PaneDivider pane={treePane} edge="right" label="Width of the tasks" />}
      <div className="editor">
        <PageTabs pages={pages} current={place.page?.hash} isTreeShown={isTreeShown}
          onShowTree={() => setIsTreeShown(true)} onClose={close} />
        <div className="pane">
          <div className="problems">
            <ProblemNotice problem={asked.problem ?? work.problem} />
            <ProblemNotice problem={actions.failure} />
          </div>
          {place.current === 'home'
            ? <HomePage tasks={tasks} isRead={work.isRead || work.problem !== undefined} hasView={hasView}
                sessions={sessions} weeks={mergedEachWeek(events)} isBusy={actions.isBusy} press={actions.press}
                onChat={answer} onStart={start} />
            : <PlaceContent route={route} place={place} views={asked.value && views} plugins={plugins}
                notices={notices} isWorkRead={work.isRead} isBusy={actions.isBusy} press={actions.press}
                onStart={start} layout={layout} onLayout={next => { setIsChatOpen(false); toggle(next) }} />}
        </div>
      </div>
      <BottomPanel tab={tab ?? (task ? 'Agents' : 'Activity')} isShown={isBottomOpen}
        agents={nestedUnder(ofTask, everyone)} chat={session} steps={chat.steps} told={told} plugins={plugins}
        isToldRead={work.isRead || !hasView || work.problem !== undefined} onTab={showTab} onFlip={() => showBottom(!isBottomOpen)} onChat={talk} />
      <ChatPane asked={answers} sessions={choices} everyone={everyone} session={session} chat={chat}
        isBusy={actions.isBusy} press={actions.press} onPick={talk} onStart={start} isReviewing={isReviewing}
        onClose={() => showChat(false)} />
      {layout === 'page' && !chatPane.isHidden && session && <PaneDivider pane={chatPane} edge="left" label="Width of the chat" />}
      <StatusBar plugins={plugins} problem={asked.problem} />
      <div className="chat-dock">
        <button type="button" className="button" onClick={() => showChat(true)}
          aria-label={session ? `Open chat: ${session.node.label}` : 'Open chat'}>
          <ChatRegular className="chat-bubble" fontSize={24} aria-hidden="true" />
          <span className="cut">{session ? `Open chat: ${session.node.label}` : 'Open chat'}</span>
        </button>
      </div>
      {switching && (
        <Switcher {...switching} tasks={tasks} sessions={sessions} kinds={newWorkFrom(plugins)}
          onMode={mode => setSwitching({ mode })} onKind={kind => setSwitching({ ...switching, kind })}
          onChat={talk} onClose={() => setSwitching(undefined)}
          onMade={address => (address ? talk(address) : setSwitching(undefined))} />
      )}
      <Confirm question={actions.question} onClose={actions.close} />
    </div>
  )
}
