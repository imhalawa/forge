export const OTHER_REQUEST = 'This commandId was already used for a different request.'

export const STOPPED_MIDWAY =
  'The command stopped before it finished. Check whether it took effect before you try again.'

export const chooseProvider = (name: string, offering: string[]): string =>
  `More than one plugin offers ${name}: ${offering.join(', ')}. ` +
  'Set "providers" in ~/.forge/config/core.json, then restart Forge.'

export const ONLY_THE_PAGE = 'Only the Forge web page can do this.'
