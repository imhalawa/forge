import { Fragment } from 'react'

import { WORD_START } from '../domain/item-name'

export const PathName = ({ text }: { text: string }) => (
  <>{text.split(WORD_START).map((part, index) => <Fragment key={index}>{index > 0 && <wbr />}{part}</Fragment>)}</>
)
