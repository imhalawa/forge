import { useEffect, useId, useRef, useState } from 'react'
import { CODE_FONT, type Shell } from '@imhalawa/forge-web/ui'

import { changeStops } from '../domain/change-stops'
import type { Sides } from '../domain/diff-sides'
import { editorThemeOf } from '../domain/editor-theme'
import { languageOf, monaco, setUpEditor } from './editor-setup'

export type DiffEditor = monaco.editor.IStandaloneDiffEditor
type Given = {
  path: string
  sides: Sides
  isSplit: boolean
  isWhole: boolean
  theme: ReturnType<Shell['useTheme']>
  isSpaceHidden: boolean
}

const OPTIONS: monaco.editor.IStandaloneDiffEditorConstructionOptions = {
  readOnly: true, domReadOnly: true, originalEditable: false, automaticLayout: true,
  useInlineViewWhenSpaceIsLimited: false, renderOverviewRuler: false, overviewRulerLanes: 0,
  renderMarginRevertIcon: false, renderGutterMenu: false, scrollBeyondLastLine: false,
  scrollbar: { vertical: 'hidden', horizontal: 'hidden', alwaysConsumeMouseWheel: false },
  minimap: { enabled: false }, stickyScroll: { enabled: false }, folding: false, glyphMargin: false,
  wordWrap: 'on', diffWordWrap: 'on', wordWrapOverride2: 'on', wrappingIndent: 'none', lineHeight: 24,
  fontFamily: CODE_FONT, fontSize: 13,
  renderLineHighlight: 'none', cursorBlinking: 'solid', contextmenu: false, tabFocusMode: true,
  occurrencesHighlight: 'off', lineNumbersMinChars: 4, lineDecorationsWidth: 24,
  bracketPairColorization: { enabled: false },
  guides: { indentation: false, bracketPairs: false, highlightActiveIndentation: false },
}

const foldedUnless = (isWhole: boolean) => ({ enabled: !isWhole, contextLineCount: 3, minimumLineCount: 3 })

const stopsOf = (editor: DiffEditor) => () => {
  const modified = editor.getModifiedEditor()
  const top = modified.getDomNode()?.getBoundingClientRect().top ?? 0
  return (editor.getLineChanges() ?? []).map(change =>
    top + modified.getTopForLineNumber(Math.max(1, change.modifiedStartLineNumber)))
}

const focusWithoutScrolling = (element: HTMLElement) => {
  for (const input of element.querySelectorAll<HTMLElement>('.native-edit-context, textarea')) {
    const focus = input.focus.bind(input)
    input.focus = () => focus({ preventScroll: true })
  }
}

const redrawRemovedWhenColoured = (original: monaco.editor.ITextModel, language: string) => {
  void monaco.editor.colorize(' ', language, {}).then(() => {
    if (original.isDisposed()) return
    original.setValue(original.getValue())
    monaco.editor.colorizeModelLine(original, original.getLineCount())
  })
}

export const useDiffEditor = ({ path, sides, isSplit, isWhole, theme, isSpaceHidden }: Given) => {
  const host = useRef<HTMLDivElement>(null)
  const id = useId()
  const [editor, setEditor] = useState<DiffEditor>()
  const [computed, setComputed] = useState(0)

  useEffect(() => {
    setUpEditor()
    const element = host.current!
    const created = monaco.editor.createDiffEditor(element, {
      ...OPTIONS, ariaLabel: path, renderSideBySide: isSplit, hideUnchangedRegions: foldedUnless(isWhole),
      ignoreTrimWhitespace: isSpaceHidden,
    })
    const modelOf = (side: string, text: string) =>
      monaco.editor.createModel(text, languageOf(path), monaco.Uri.from({ scheme: side, path: `/${id}/${path}` }))
    const models = { original: modelOf('old', sides.original), modified: modelOf('new', sides.modified) }
    created.setModel(models)
    focusWithoutScrolling(element)
    redrawRemovedWhenColoured(models.original, models.original.getLanguageId())

    const fit = () => {
      const editors = [created.getOriginalEditor(), created.getModifiedEditor()]
      element.style.height = `${Math.max(...editors.map(one => one.getContentHeight()))}px`
    }
    created.getOriginalEditor().onDidContentSizeChange(fit)
    created.getModifiedEditor().onDidContentSizeChange(fit)
    created.onDidUpdateDiff(() => setComputed(before => before + 1))

    const section = element.closest('[data-file]')!
    changeStops.set(section, stopsOf(created))
    setEditor(created)
    return () => {
      changeStops.delete(section)
      created.dispose()
      models.original.dispose()
      models.modified.dispose()
    }
  }, [path, id, sides.original, sides.modified])

  useEffect(() => {
    editor?.updateOptions({ renderSideBySide: isSplit })
    editor?.getOriginalEditor().updateOptions({ wordWrapOverride2: isSplit ? 'on' : 'off' })
  }, [editor, isSplit])
  useEffect(() => editor?.updateOptions({ hideUnchangedRegions: foldedUnless(isWhole) }), [editor, isWhole])
  useEffect(() => editor?.updateOptions({ ignoreTrimWhitespace: isSpaceHidden }), [editor, isSpaceHidden])
  useEffect(() => {
    monaco.editor.defineTheme('forge', editorThemeOf(theme.mode, theme.colors))
    monaco.editor.setTheme('forge')
  }, [theme.mode, theme.colors])

  return { host, editor, computed }
}
