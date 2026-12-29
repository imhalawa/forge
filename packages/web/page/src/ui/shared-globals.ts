import * as fluent from '@fluentui/react-components'
import * as toolkit from '@reduxjs/toolkit'
import * as react from 'react'
import * as reactDom from 'react-dom'
import * as jsxRuntime from 'react/jsx-runtime'
import * as reactRedux from 'react-redux'

import * as ui from './exports'

export const shareWithModules = (): void => {
  Object.assign(globalThis, {
    forgeShared: {
      'react': react,
      'react/jsx-runtime': jsxRuntime,
      'react-dom': reactDom,
      '@fluentui/react-components': fluent,
      '@reduxjs/toolkit': toolkit,
      'react-redux': reactRedux,
      '@imhalawa/forge-web/ui': ui,
    },
  })
}
