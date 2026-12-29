export const reviewRequest = (address: string, branch: string, base?: string, skill?: string): string =>
  [
    `Review the change on "${branch}"${base ? `, compared with ${base}` : ''}.`,
    `Its address is ${address}`,
    '',
    ...(skill ? [`Use the "${skill}" skill for the review.`] : []),
    '1. Read the change with the forge read-diff tool at that address.',
    '2. Look for bugs, missed cases, missing tests and needless code.',
    '3. For each finding, call the forge suggest-review-comment tool at that address,',
    '   with the path, the line and one short, plain comment.',
    '',
    'Change no file, and send nothing to anyone.',
  ].join('\n')
