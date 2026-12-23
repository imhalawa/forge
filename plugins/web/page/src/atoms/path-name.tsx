import { Fragment } from 'react'

const WORD_START = /(?<=[a-z0-9])(?=[A-Z])|(?<=[/_-])/

export const PathName = ({ text }: { text: string }) => (
  <>{text.split(WORD_START).map((part, index) => <Fragment key={index}>{index > 0 && <wbr />}{part}</Fragment>)}</>
)
