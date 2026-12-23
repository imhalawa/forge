const commandWord = (pattern: string) => new RegExp(`(?<=^|[\\s;&|(])${pattern}(?=\\s|$|[;&|)])`, 'g')

const DOTNET_REPORTER_SET = /--logger\b|--results-directory\b/
const REPORTER_SET = /--reporter\b/
const JEST_REPORTER_SET = /--json\b|--outputFile\b/
const PYTEST_REPORTER_SET = /--junitxml\b/

type Runner = {
  invocation: RegExp
  alreadySet: RegExp
  extension: string
  flags: (target: string) => string
}

const RUNNERS: readonly Runner[] = [
  {
    invocation: commandWord('dotnet\\s+test'),
    alreadySet: DOTNET_REPORTER_SET,
    extension: '',
    flags: folder => ` --results-directory '${folder}' --logger trx`,
  },
  {
    invocation: commandWord('bun\\s+test'),
    alreadySet: REPORTER_SET,
    extension: '.xml',
    flags: file => ` --reporter=junit --reporter-outfile='${file}'`,
  },
  {
    invocation: commandWord('vitest(?:\\s+run)?'),
    alreadySet: REPORTER_SET,
    extension: '.xml',
    flags: file => ` --reporter=default --reporter=junit --outputFile.junit='${file}'`,
  },
  {
    invocation: commandWord('jest'),
    alreadySet: JEST_REPORTER_SET,
    extension: '.json',
    flags: file => ` --json --outputFile='${file}'`,
  },
  {
    invocation: commandWord('pytest'),
    alreadySet: PYTEST_REPORTER_SET,
    extension: '.xml',
    flags: file => ` --junitxml='${file}'`,
  },
]

export const withReporters = (command: string, folder: string): string | undefined => {
  let fileIndex = 0
  let rewritten = command

  for (const runner of RUNNERS) {
    if (runner.alreadySet.test(command)) continue

    rewritten = rewritten.replace(runner.invocation, invocation => {
      const target = runner.extension ? `${folder}/${fileIndex++}${runner.extension}` : folder
      return `${invocation}${runner.flags(target)}`
    })
  }
  return rewritten === command ? undefined : rewritten
}
