import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import path from 'path'
import CopyPlugin from 'copy-webpack-plugin'
import TerserPlugin from 'terser-webpack-plugin'
import WebpackAssetsManifest from 'webpack-assets-manifest'

const { NODE_ENV = 'development' } = process.env

const withDefault = (value, fallback) => value ?? fallback

const brandColourVariables =
  `$brand-primary: ${withDefault(process.env.BRAND_COLOUR_PRIMARY, '#044918')};\n` +
  `$brand-secondary: ${withDefault(process.env.BRAND_COLOUR_SECONDARY, '#ECA93E')};\n` +
  `$brand-background: ${withDefault(process.env.BRAND_COLOUR_BACKGROUND, '#FAF1E6')};\n`

const require = createRequire(import.meta.url)
const dirname = path.dirname(fileURLToPath(import.meta.url))

const govukFrontendPath = path.dirname(
  require.resolve('govuk-frontend/package.json')
)

const defraFormsPath = path.dirname(
  require.resolve('@defra/forms-engine-plugin/package.json')
)

const maplibreGlPath = path.dirname(require.resolve('maplibre-gl/package.json'))

// The engine's client scripts, and the app's stand-in for its `map.js`
// (see src/client/javascripts/map-defaults.js)
const defraFormsClientPath = path.join(
  defraFormsPath,
  '.server/client/javascripts'
)
const mapDefaultsPath = path.join(
  dirname,
  'src/client/javascripts/map-defaults.js'
)

const ruleTypeAssetResource = 'asset/resource'

/**
 * @type {Configuration}
 */
export default {
  context: path.resolve(dirname, 'src/client'),
  entry: {
    application: {
      import: ['./javascripts/application.js', './stylesheets/application.scss']
    },
    maps: {
      import: ['./javascripts/maps.js']
    },
    constraints: {
      import: ['./javascripts/constraints-map.js']
    },
    'summary-map': {
      import: ['./javascripts/summary-map.js']
    }
  },
  experiments: {
    outputModule: true
  },
  mode: NODE_ENV === 'production' ? 'production' : 'development',
  devtool: NODE_ENV === 'production' ? 'source-map' : 'inline-source-map',
  watchOptions: {
    aggregateTimeout: 200,
    poll: 1000
  },
  output: {
    filename:
      NODE_ENV === 'production'
        ? 'javascripts/[name].[contenthash:7].min.js'
        : 'javascripts/[name].js',

    chunkFilename:
      NODE_ENV === 'production'
        ? 'javascripts/[name].[chunkhash:7].min.js'
        : 'javascripts/[name].js',

    path: path.join(dirname, '.public'),
    clean: true,
    publicPath: '/public/',
    libraryTarget: 'module',
    module: true
  },
  resolve: {
    alias: {
      '/public/assets': path.join(govukFrontendPath, 'dist/govuk/assets'),

      // @defra/interactive-map's for the Esri and OpenLayers providers.
      '@arcgis/core': false,
      ol: false
    }
  },
  module: {
    rules: [
      {
        test: /\.(js|mjs|scss)$/,
        loader: 'source-map-loader',
        enforce: 'pre'
      },
      {
        test: /\.js$/,
        loader: 'babel-loader',
        exclude: /node_modules/,
        options: {
          browserslistEnv: 'javascripts',
          cacheDirectory: true,
          extends: path.join(dirname, 'babel.config.cjs'),
          presets: [
            [
              '@babel/preset-env',
              {
                // Apply bug fixes to avoid transforms
                bugfixes: true,

                // Apply smaller "loose" transforms for browsers
                loose: true,

                // Skip CommonJS modules transform
                modules: false
              }
            ]
          ]
        },

        // Flag loaded modules as side effect free
        sideEffects: false
      },
      {
        test: /\.scss$/,
        type: ruleTypeAssetResource,
        generator: {
          binary: false,
          filename:
            NODE_ENV === 'production'
              ? 'stylesheets/[name].[contenthash:7].min.css'
              : 'stylesheets/[name].css'
        },
        use: [
          'postcss-loader',
          {
            loader: 'sass-loader',
            options: {
              // Inserted after any leading `@use` rules, which must stay first in the file
              additionalData: (content) =>
                content.replace(
                  /^((?:@use\s+.*;\s*\n)*)/,
                  `$1${brandColourVariables}`
                ),
              sassOptions: {
                loadPaths: [
                  path.join(dirname, 'src/client/stylesheets'),
                  path.join(dirname, 'src/server/common/components'),
                  path.join(dirname, 'src/server/common/templates/partials')
                ],
                quietDeps: true,
                sourceMapIncludeSources: true,
                style: 'expanded'
              },
              warnRuleAsWarning: true
            }
          }
        ]
      },
      {
        test: /\.(png|svg|jpe?g|gif)$/,
        type: ruleTypeAssetResource,
        generator: {
          filename: 'assets/images/[name][ext]'
        }
      },
      {
        test: /\.(ico)$/,
        type: ruleTypeAssetResource,
        generator: {
          filename: 'assets/images/[name][ext]'
        }
      },
      {
        test: /\.(woff|woff2|eot|ttf|otf)$/,
        type: ruleTypeAssetResource,
        generator: {
          filename: 'assets/fonts/[name][ext]'
        }
      }
    ]
  },
  optimization: {
    minimize: NODE_ENV === 'production',
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          // Use webpack default compress options
          // https://webpack.js.org/configuration/optimization/#optimizationminimizer
          compress: { passes: 2 },

          // Allow Terser to remove @preserve comments
          format: { comments: false },

          // Include sources content from dependency source maps
          sourceMap: {
            includeSources: true
          },

          // Compatibility workarounds
          safari10: true
        }
      })
    ],

    // Skip bundling unused modules
    providedExports: true,
    sideEffects: true,
    usedExports: true
  },
  plugins: [
    new WebpackAssetsManifest(),

    // Route the engine's own `./map.js` imports (from its location and
    // geospatial maps) through map-defaults.js, so the app can set their
    // initial centre and bounds.
    {
      /** @param {Compiler} compiler */
      apply(compiler) {
        new compiler.webpack.NormalModuleReplacementPlugin(
          /^\.\/map\.js$/,
          // resource.context is the importing module's directory, which
          // webpack already gives as an absolute, normalised path
          (resource) => {
            if (resource.context === defraFormsClientPath) {
              resource.request = mapDefaultsPath
            }
          }
        ).apply(compiler)
      }
    },

    new CopyPlugin({
      patterns: [
        {
          from: path.join(govukFrontendPath, 'dist/govuk/assets'),
          to: 'assets'
        },
        {
          from: path.join(
            defraFormsPath,
            '.public/stylesheets/application.min.css'
          ),
          to: 'stylesheets/dxt-application.min.css'
        },
        {
          from: path.join(
            defraFormsPath,
            '.public/javascripts/application.min.js'
          ),
          to: 'javascripts/dxt-application.min.js'
        },
        { from: path.join(defraFormsPath, '.public/assets'), to: 'dxt-assets' },
        {
          // MapLibre GL loads its worker as a same-directory module via
          // `new URL('./maplibre-gl-worker(-dev)?.mjs', import.meta.url)`,
          // a dynamic reference webpack can't bundle — so the worker file
          // (and the `maplibre-gl-shared(-dev)?.mjs` module it imports) has
          // to be copied alongside the output chunks by hand.
          from: path.join(
            maplibreGlPath,
            'dist/maplibre-gl-{worker,shared}*.mjs*'
          ),
          to: 'javascripts/[name][ext]'
        },
        {
          from: path.join(dirname, 'src/client/assets/images'),
          to: 'assets/images'
        },
        {
          from: join(defraFormsPath, '../interactive-map/assets'),
          to: 'dxt-assets/interactive-map/assets'
        },
        {
          from: join(defraFormsPath, './.server/client/images/esri-logo.png'),
          to: 'dxt-assets/interactive-map/assets/images'
        }
      ]
    })
  ],
  stats: {
    errorDetails: true,
    loggingDebug: ['sass-loader'],
    preset: 'minimal'
  },
  target: 'browserslist:javascripts'
}

/**
 * @import { Compiler, Configuration } from 'webpack'
 */
