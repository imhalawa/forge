import { ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import type { ReactNode } from 'react'

export const Summary = ({ children }: { children: ReactNode }) => (
  <summary>
    <ChevronRightRegular className="fold-shut" fontSize={16} aria-hidden="true" />
    <ChevronDownRegular className="fold-open" fontSize={16} aria-hidden="true" />
    {children}
  </summary>
)
