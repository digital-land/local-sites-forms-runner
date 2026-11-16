// forms-engine-plugin v4 exported `map.defaultConfig`
// so the app could centre and bound those maps before `initMaps()`. v5 replaced
// it with `getDefaultConfig()`, which returns a fresh object on every call and
// it cannot be set from outside.

// eslint-disable-next-line n/no-unpublished-import -- not in the package's exports map
import { getDefaultConfig as getEngineDefaultConfig } from '../../../node_modules/@defra/forms-engine-plugin/.server/client/javascripts/map.js'

// eslint-disable-next-line import/export, n/no-unpublished-import
export * from '../../../node_modules/@defra/forms-engine-plugin/.server/client/javascripts/map.js'

/** @type {Record<string, unknown>} */
let overrides = {}

/**
 * Merge options into the initial config of every map the engine creates
 * with `getDefaultConfig()`. Call before `initMaps()`.
 * @param {Record<string, unknown>} options - e.g. center, zoom, extent, maxBounds
 */
export function setMapDefaults(options) {
  overrides = { ...overrides, ...options }
}

/**
 * The engine's defaults with the app's overrides applied.
 */
// eslint-disable-next-line import/export -- overrides the engine's export
export const getDefaultConfig = () => ({
  ...getEngineDefaultConfig(),
  ...overrides
})
