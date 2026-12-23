import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const filesAt = (location: string): string[] => {
  if (!existsSync(location)) return []
  if (!statSync(location).isDirectory()) return [location]

  const entries = readdirSync(location, { withFileTypes: true })
  return entries.filter(entry => entry.isFile()).map(entry => join(location, entry.name))
}

export const reportsAt = (locations: string[], since: number): string[] => {
  const files = locations.flatMap(filesAt)
  const written = files.filter(file => statSync(file).mtimeMs >= since)
  return written.map(file => readFileSync(file, 'utf8'))
}
