import { KINDS, STATES } from './state/report'
import { TEMPLATES } from './views/template-fill'

export const FIELDS = ['ticket', 'lane', 'kind', 'needsYou', 'ask', 'title', 'line', 'facts', 'sections',
  'evidence', 'choices', 'state', 'pr', 'step', 'session', 'template', 'fill'] as const

const labelled = (firstName: string, secondName: string) => ({
  type: 'object',
  properties: { [firstName]: { type: 'string' }, [secondName]: { type: 'string' } },
  required: [firstName, secondName],
})

export const forgeReportSchema = {
  type: 'object',
  properties: {
    ticket: { type: 'string', description: 'The parent ticket\'s key, the one /forge works on, e.g. "PROJ-123"; never a sub-task\'s key' },
    lane: {
      type: 'string',
      description: 'Exactly "<lane id> · <PR>" from the lane registry, e.g. "wt-2 · S1·2"; absent for the conductor and for planning',
    },
    kind: { type: 'string', enum: KINDS },
    needsYou: { type: 'boolean' },
    ask: { type: 'string', description: 'When needsYou: the one line for the band and the Now box, e.g. "Merge PR #41"' },
    title: { type: 'string', description: 'One line; on the conductor\'s `started` report, the parent ticket\'s summary' },
    line: { type: 'string', description: 'One sentence' },
    facts: {
      type: 'array',
      description: 'Pairs of label and value: branch, base, PR, why first',
      items: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 2 },
    },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: { label: { type: 'string' }, items: { type: 'array', items: { type: 'string' }, maxItems: 3 } },
        required: ['label', 'items'],
      },
    },
    evidence: { type: 'array', description: 'file:line, query and result, diff, log', items: labelled('label', 'text') },
    choices: { type: 'array', description: 'What happens on each answer', items: labelled('label', 'then') },
    state: { type: 'string', enum: STATES },
    pr: {
      type: 'object',
      properties: {
        number: { type: 'number' },
        base: { type: 'string' },
        checks: { type: 'array', description: '[passed, total]', items: { type: 'number' }, minItems: 2, maxItems: 2 },
        approvals: { type: 'number' },
        fixed: { type: 'number' },
      },
      required: ['number', 'base'],
    },
    step: {
      type: 'string',
      description: 'The current step, e.g. "criterion 2 of 3"; on a planning report, exactly "Problem", "Approach" or "Sub-tasks"',
    },
    session: { type: 'string', description: "the lane runner's session or agent id" },
    template: {
      type: 'string', enum: TEMPLATES,
      description: 'The card template (skills/forge/templates.md). With it, send its blanks as `fill`, and leave out kind, needsYou, state, title and line: the card writes them.',
    },
    fill: { type: 'object', description: "The template's blanks, as templates.md lists them" },
  },
  required: ['ticket'],
}
