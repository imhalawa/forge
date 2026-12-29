import consoleIcon from 'material-icon-theme/icons/console.svg' with { type: 'text' }
import csharpIcon from 'material-icon-theme/icons/csharp.svg' with { type: 'text' }
import cssIcon from 'material-icon-theme/icons/css.svg' with { type: 'text' }
import databaseIcon from 'material-icon-theme/icons/database.svg' with { type: 'text' }
import dockerIcon from 'material-icon-theme/icons/docker.svg' with { type: 'text' }
import documentIcon from 'material-icon-theme/icons/document.svg' with { type: 'text' }
import editorconfigIcon from 'material-icon-theme/icons/editorconfig.svg' with { type: 'text' }
import fileIcon from 'material-icon-theme/icons/file.svg' with { type: 'text' }
import gitIcon from 'material-icon-theme/icons/git.svg' with { type: 'text' }
import htmlIcon from 'material-icon-theme/icons/html.svg' with { type: 'text' }
import imageIcon from 'material-icon-theme/icons/image.svg' with { type: 'text' }
import javascriptIcon from 'material-icon-theme/icons/javascript.svg' with { type: 'text' }
import jsonIcon from 'material-icon-theme/icons/json.svg' with { type: 'text' }
import licenseIcon from 'material-icon-theme/icons/license.svg' with { type: 'text' }
import lockIcon from 'material-icon-theme/icons/lock.svg' with { type: 'text' }
import makefileIcon from 'material-icon-theme/icons/makefile.svg' with { type: 'text' }
import markdownIcon from 'material-icon-theme/icons/markdown.svg' with { type: 'text' }
import nodejsIcon from 'material-icon-theme/icons/nodejs.svg' with { type: 'text' }
import pythonIcon from 'material-icon-theme/icons/python.svg' with { type: 'text' }
import reactIcon from 'material-icon-theme/icons/react.svg' with { type: 'text' }
import reactTsIcon from 'material-icon-theme/icons/react_ts.svg' with { type: 'text' }
import settingsIcon from 'material-icon-theme/icons/settings.svg' with { type: 'text' }
import svgIcon from 'material-icon-theme/icons/svg.svg' with { type: 'text' }
import terraformIcon from 'material-icon-theme/icons/terraform.svg' with { type: 'text' }
import tomlIcon from 'material-icon-theme/icons/toml.svg' with { type: 'text' }
import tsconfigIcon from 'material-icon-theme/icons/tsconfig.svg' with { type: 'text' }
import typescriptIcon from 'material-icon-theme/icons/typescript.svg' with { type: 'text' }
import visualstudioIcon from 'material-icon-theme/icons/visualstudio.svg' with { type: 'text' }
import xmlIcon from 'material-icon-theme/icons/xml.svg' with { type: 'text' }
import yamlIcon from 'material-icon-theme/icons/yaml.svg' with { type: 'text' }

const BY_NAME: Record<string, string> = {
  dockerfile: dockerIcon,
  makefile: makefileIcon,
  license: licenseIcon,
  '.gitignore': gitIcon,
  '.editorconfig': editorconfigIcon,
  'package.json': nodejsIcon,
  'tsconfig.json': tsconfigIcon,
}

const BY_EXTENSION: Record<string, string> = {
  cs: csharpIcon,
  csproj: visualstudioIcon,
  sln: visualstudioIcon,
  ts: typescriptIcon,
  tsx: reactTsIcon,
  js: javascriptIcon,
  jsx: reactIcon,
  json: jsonIcon,
  md: markdownIcon,
  yml: yamlIcon,
  yaml: yamlIcon,
  css: cssIcon,
  html: htmlIcon,
  xml: xmlIcon,
  props: settingsIcon,
  sh: consoleIcon,
  py: pythonIcon,
  sql: databaseIcon,
  tf: terraformIcon,
  lock: lockIcon,
  png: imageIcon,
  jpg: imageIcon,
  svg: svgIcon,
  toml: tomlIcon,
  txt: documentIcon,
}

export const extensionOf = (path: string): string => {
  const name = path.slice(path.lastIndexOf('/') + 1)
  const dot = name.lastIndexOf('.')
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase()
}

export const fileIconOf = (path: string): string => {
  const name = path.slice(path.lastIndexOf('/') + 1).toLowerCase()
  return BY_NAME[name] ?? BY_EXTENSION[extensionOf(path)] ?? fileIcon
}
