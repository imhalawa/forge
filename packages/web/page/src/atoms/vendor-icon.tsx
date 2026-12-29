import type { FluentIcon } from '@fluentui/react-icons'

export const vendorIcon = (svg: string): FluentIcon => ({ className, fontSize, title, 'aria-label': label }) => {
  const read = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  return (
    <span {...read} className={['vendor-icon', className].filter(Boolean).join(' ')} style={{ fontSize }}
      title={title} dangerouslySetInnerHTML={{ __html: svg }} />
  )
}
