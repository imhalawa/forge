export const REVIEW_QUERY = 'read-review'

export const DIFF_QUERY = 'read-diff'

export const folderOf = (address: string): string => address.slice(address.indexOf(':') + 1)
