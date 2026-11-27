import pkg from './package.json' with { type: 'json' };
import { APP_NAME } from './src/config.ts';

export default {
  manifest_version: 3,
  name: APP_NAME,
  short_name: APP_NAME,
  version: pkg.version,
  description:
    'See any store’s theme, apps, ad pixels, bestsellers and price changes. For Shopify stores. Not affiliated with Shopify Inc.',
  icons: { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png', 128: 'icons/128.png' },
  action: {
    default_popup: 'popup/index.html',
    default_title: APP_NAME,
    default_icon: { 16: 'icons/16.png', 32: 'icons/32.png' },
  },
  options_page: 'options/index.html',
  background: { service_worker: 'background.js', type: 'module' },
  permissions: ['storage', 'unlimitedStorage', 'alarms', 'notifications', 'activeTab', 'scripting'],
  host_permissions: ['https://extensionpay.com/*'],
  optional_host_permissions: ['https://*/*'],
  content_scripts: [{ matches: ['https://extensionpay.com/*'], js: ['extpay-content.js'], run_at: 'document_start' }],
  minimum_chrome_version: '116',
} satisfies chrome.runtime.ManifestV3;
