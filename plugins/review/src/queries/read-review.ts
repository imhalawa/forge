import type { Asked } from '@imhalawa/forge-sdk'
import { fields, flag, list, number, text } from '@imhalawa/forge-sdk/shapes'

import { findSession } from '../store/attached-sessions'
import { lastTestRun } from '../adapters/test-run'
import { type ReviewedFolder, reviewedFolder } from '../adapters/reviewed-folder'
import type { ChangedFile } from '../domain/changed-file'
import { isOpen, type KeptComment } from '../domain/comment'
import { isOutdated } from '../domain/comment-anchor'
import { comment } from '../domain/shapes'
import type { Settings } from '../settings'
import { shownSummary } from '../domain/summary'
import { isApproved } from '../store/approvals'
import { readComments, toShown } from '../store/comments'
import { readMarks } from '../store/reviewed-marks'
import { readSummary } from '../store/summaries'

const file = fields(
  { path: text, state: text },
  { additions: number, deletions: number, isStaged: flag, isReviewed: flag, hasSince: flag, version: text },
)

const testRun = fields({
  at: number, passed: number, skipped: number, isOutdated: flag,
  failures: list(fields({ name: text }, { message: text })),
})

const summarized = fields({ path: text, line: text })
const summary = fields({ what: text, why: text, groups: list(fields({ name: text, files: list(summarized) })) }, {
  isOutdated: flag,
  flow: text,
})

export const about = 'The changed files and review comments of one working folder.'
export const answersFor = ['git']
export const output = fields(
  { files: list(file), comments: list(comment) },
  { isApproved: flag, base: text, branch: text, session: text, tests: testRun, summary },
)
export const timeoutSeconds = 30

type ReviewedFile = Omit<ChangedFile, 'version' | 'isBinary'> & Partial<ChangedFile>

const UNCHANGED = { state: 'changed', additions: 0, deletions: 0, isStaged: false } as const

const stillShown = (files: ChangedFile[], comments: KeptComment[]): KeptComment[] => {
  const kept = new Set([...files, ...comments.filter(isOpen)].map(({ path }) => path))
  return comments.filter(comment => kept.has(comment.path))
}

const withCommented = (files: ChangedFile[], comments: KeptComment[]): ReviewedFile[] => {
  const commented = [...new Set(comments.map(comment => comment.path))]
  const gone = commented.filter(path => !files.some(file => file.path === path))
  const unchanged = gone.map((path): ReviewedFile => ({ path, ...UNCHANGED }))
  return [...files, ...unchanged]
}

const wholeFiles = (reviewed: ReviewedFolder, files: ChangedFile[], comments: KeptComment[]) => {
  const commented = new Set(comments.map(comment => comment.path))
  return Promise.all(files.map(async file => {
    const whole = commented.has(file.path) ? await reviewed.readWhole(file.path) : undefined
    return whole ? { ...file, patch: whole.patch } : file
  }))
}

export const reviewOf = async (reviewed: ReviewedFolder) => {
  const found = await reviewed.readFiles()
  const { branch, base } = await reviewed.readBranch()
  const comments = stillShown(found, await readComments(reviewed.core, reviewed.folder))

  const marks = await readMarks(reviewed.core, reviewed.folder)
  const files = withCommented(found, comments).map(({ patch, ...file }) => {
    const mark = marks.get(file.path)
    const isReviewed = file.version !== undefined && mark?.version === file.version
    const hasSince = !isReviewed && file.version !== undefined && mark?.hasText === true
    return { ...file, isReviewed, ...(hasSince && { hasSince }) }
  })
  const wholes = await wholeFiles(reviewed, found, comments)
  const shown = comments.map(comment => toShown({ ...comment, isOutdated: isOutdated(comment, wholes) }))

  const session = await findSession(reviewed.core, reviewed.folder, branch)
  const approved = await isApproved(reviewed, found)

  const tests = await lastTestRun(reviewed.core, reviewed.folder)

  const written = shownSummary(await readSummary(reviewed.core, reviewed.folder, branch), found)

  const answer = { files, comments: shown, isApproved: approved, base, branch }
  return { ...answer, ...(session && { session }), ...(tests && { tests }), ...(written && { summary: written }) }
}

export default async (asked: Asked<Settings>) => {
  const reviewed = await reviewedFolder(asked)
  return reviewOf(reviewed)
}
