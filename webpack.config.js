import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import path from 'path'
import CopyPlugin from 'copy-webpack-plugin'
import { CleanWebpackPlugin } from 'clean-webpack-plugin'
import TerserPlugin from 'terser-webpack-plugin'
import WebpackAssetsManifest from 'webpack-assets-manifest'

const { NODE_ENV = 'development' } = process.env

const require = createRequire(import.meta.url)
const dirname = path.dirname(fileURLToPath(import.meta.url))

const govukFrontendPath = path.dirname(
  require.resolve('govuk-frontend/package.json')
)

const defraFormsPath = path.dirname(
  require.resolve('@defra/forms-engine-plugin/package.json')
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
    publicPath: '/public/',
    libraryTarget: 'module',
    module: true
  },
  resolve: {
    alias: {
      '/public/assets': path.join(govukFrontendPath, 'dist/govuk/assets')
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
    new CleanWebpackPlugin(),
    new WebpackAssetsManifest(),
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
          from: path.join(dirname, 'src/client/assets/images'),
          to: 'assets/images'
        },
        {
          from: join(defraFormsPath, '../interactive-map/dist'),
          to: 'assets/interactive-map'
        },
        {
          from: join(defraFormsPath, '../interactive-map/providers/maplibre'),
          to: 'assets/interactive-map/providers/maplibre'
        },
        {
          from: join(
            defraFormsPath,
            '../interactive-map/providers/beta/open-names'
          ),
          to: 'assets/interactive-map/providers/open-names'
        },
        {
          from: join(
            defraFormsPath,
            '../interactive-map/plugins/beta/map-styles/dist'
          ),
          to: 'assets/interactive-map/plugins/map-styles/dist'
        },
        {
          from: join(
            defraFormsPath,
            '../interactive-map/plugins/beta/scale-bar/dist'
          ),
          to: 'assets/interactive-map/plugins/scale-bar/dist'
        },
        {
          from: join(
            defraFormsPath,
            '../interactive-map/plugins/interact/dist'
          ),
          to: 'assets/interactive-map/plugins/interact/dist'
        },
        {
          from: join(defraFormsPath, '../interactive-map/plugins/search/dist'),
          to: 'assets/interactive-map/plugins/search/dist'
        },
        {
          from: join(
            defraFormsPath,
            '../interactive-map/plugins/beta/draw-ml/dist'
          ),
          to: 'assets/interactive-map/plugins/draw-ml/dist'
        },
        {
          from: join(
            defraFormsPath,
            '../interactive-map/plugins/beta/datasets/dist'
          ),
          to: 'assets/interactive-map/plugins/datasets/dist'
        },
        {
          from: join(defraFormsPath, '../interactive-map/assets'),
          to: 'assets/interactive-map/assets'
        },
        {
          from: join(defraFormsPath, './.server/client/images/esri-logo.png'),
          to: 'assets/interactive-map/assets/images'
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
 * @import { Configuration } from 'webpack'
 */
