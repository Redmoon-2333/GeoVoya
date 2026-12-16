import { defineConfig } from '@playwright/test'

const port=Number(process.env.GEOVOYA_TEST_PORT || 4173)
if(!Number.isInteger(port) || port<1024 || port>65535)throw Error('Invalid test port')
const baseURL='http://127.0.0.1:'+port
export default defineConfig({
  testDir:'.',testMatch:['public-trail/anonymous.spec.ts','e2e/*.spec.ts'],
  outputDir:'test-results/browser-'+port, workers:1, reporter:'list',
  timeout:210_000, expect:{ timeout:12_000 },
  use:{
    baseURL, channel:process.env.PLAYWRIGHT_CHANNEL || 'chrome',
    serviceWorkers:'block', screenshot:'only-on-failure',
    viewport:{ width:1440,height:900 }, reducedMotion:'reduce',
  },
  webServer:{
    command:'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port '+port+' --strictPort',
    url:baseURL,reuseExistingServer:false,
  },
})
