import type { Surface } from '../surface'

// A press target is a Button around a card: the host grows its button around the card Box, so the hover tint and the click area are the card exactly.
export const press = (k: Surface, key: string, buttonProps: Record<string, unknown>, content: any, extra: Record<string, unknown> = {}) => (
  <k.Button key={key} plain {...buttonProps}>
    <k.Box key={`press:${key}`} flexDirection="column" {...extra}>{content}</k.Box>
  </k.Button>
)
