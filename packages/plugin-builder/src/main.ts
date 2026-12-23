#!/usr/bin/env bun
import { join } from 'node:path'

import { buildPlugin } from './build-plugin'

const source = process.cwd()
const output = join(source, 'dist')
await buildPlugin(source, output)
console.log(`built ${output}`)
