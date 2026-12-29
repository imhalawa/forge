const ATTACHMENT = /\/attachments\/([0-9a-f-]{36}\.[a-z0-9]{1,8})$/u
const PICTURE = /\.(png|jpe?g|gif|webp)$/iu

export const attachmentOf = (href: string): string | undefined => ATTACHMENT.exec(decodeURI(href))?.[1]

export const isPicture = (name: string): boolean => PICTURE.test(name)

export const markdownFor = (name: string, path: string): string => {
  const words = name.replace(/[[\]]/gu, '')
  const link = `[${words}](<${path}>)`
  return isPicture(path) ? `!${link}` : link
}

export const withAdded = (text: string, markdown: string): string =>
  text.trim() ? `${text.trimEnd()}\n\n${markdown}\n` : `${markdown}\n`
