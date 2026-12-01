import { defineConfig } from '@apps-in-toss/web-framework/config'

export default defineConfig({
  appName: 'junkgeartower',
  permissions: [],
  navigationBar: {
    withBackButton: true,
    withHomeButton: false,
    transparentBackground: true,
    theme: 'dark',
  },
  webView: {
    allowsInlineMediaPlayback: true,
    bounces: false,
    pullToRefreshEnabled: false,
    overScrollMode: 'never',
    mediaPlaybackRequiresUserAction: false,
    allowsBackForwardNavigationGestures: false,
  },
  webBundleDir: 'dist',
})
