const ADDRESS_PREFIX = 'git:'

export const addressOf = (folder: string): string => `${ADDRESS_PREFIX}${folder}`

export const folderIn = (address: string): string => address.slice(ADDRESS_PREFIX.length)
