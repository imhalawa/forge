const ADDRESS_PREFIX = 'tests:'

export const folderOf = (address: string): string => address.slice(ADDRESS_PREFIX.length)
