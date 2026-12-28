export const reviewRequest = (address: string, branch: string, base?: string): string =>
  [
    `Review the change on "${branch}" at ${address}${base ? `, compared with ${base}` : ''}.`,
    `Read it with the forge read-diff tool at the address ${address}.`,
    'Look for bugs, missed cases, missing tests and needless code.',
    `For each finding, call the forge suggest-review-comment tool at the address ${address}`,
    'with the path, the line and one short, plain comment.',
    'Change no file, and send nothing to anyone.',
  ].join('\n')
