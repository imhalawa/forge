const CSHARP_REFERENCES = [
  'simplicity',
  'types',
  'collections',
  'naming',
  'syntax',
  'nullability',
  'errors-and-async',
  'logging-and-comments',
  'apis',
]

const BUILD_FILE_ENDINGS = [
  '.csproj', '.props', '.targets', '.sln', '.slnx', '/.editorconfig', '/global.json',
]

const TEST_FOLDERS = ['/test/', '/tests/']
const TEST_PROJECT_MARK = 'Tests'

const isTestFile = (path: string): boolean => {
  if (TEST_FOLDERS.some(folder => path.includes(folder))) return true
  const folders = path.slice(0, path.lastIndexOf('/') + 1)
  return folders.includes(TEST_PROJECT_MARK)
}

export const referencesFor = (path: string): string[] => {
  if (BUILD_FILE_ENDINGS.some(ending => path.endsWith(ending))) return ['build']
  if (!path.endsWith('.cs')) return []
  return isTestFile(path) ? [...CSHARP_REFERENCES, 'tests'] : CSHARP_REFERENCES
}
