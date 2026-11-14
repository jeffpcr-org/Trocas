/**
 * Expo config plugin: allows plain HTTP to the loopback addresses on Android, and to nothing else.
 *
 * Since Android 9 (API 28) a release build refuses every cleartext request unless a network security
 * config says otherwise. The API is not hosted yet, so on a phone it is reached through
 * `adb reverse tcp:3333 tcp:3333`, which makes it appear at `http://localhost:3333` — and without this
 * exception the app would report "API indisponível" while the API is up.
 *
 * It allows exactly the hosts the app itself accepts over plain http (`src/config/env.ts`: localhost
 * and 127.0.0.1). It is deliberately not `usesCleartextTraffic="true"`, which would let the app send
 * an identity header over plain http to any server. Anything else must be https.
 *
 * Remove this plugin (and its entry in app.json) once the API is served over https.
 */
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const CONFIG_NAME = 'network_security_config';

const NETWORK_SECURITY_CONFIG = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <!-- Everything not listed here keeps Android's default: https only. -->
  <domain-config cleartextTrafficPermitted="true">
    <domain includeSubdomains="false">localhost</domain>
    <domain includeSubdomains="false">127.0.0.1</domain>
  </domain-config>
</network-security-config>
`;

function withLocalhostCleartext(initialConfig) {
  const withManifest = withAndroidManifest(initialConfig, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application) {
      application.$['android:networkSecurityConfig'] = `@xml/${CONFIG_NAME}`;
    }
    return mod;
  });

  return withDangerousMod(withManifest, [
    'android',
    (mod) => {
      const directory = path.join(
        mod.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml',
      );
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(path.join(directory, `${CONFIG_NAME}.xml`), NETWORK_SECURITY_CONFIG);
      return mod;
    },
  ]);
}

module.exports = withLocalhostCleartext;
