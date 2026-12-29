type Scrolled = { scrollTop: number; clientHeight: number; scrollHeight: number }

export const canScroll = ({ scrollTop, clientHeight, scrollHeight }: Scrolled, by: number): boolean =>
  by < 0 ? scrollTop > 0 : Math.ceil(scrollTop + clientHeight) < scrollHeight
