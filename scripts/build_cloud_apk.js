const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

async function main() {
  console.log('--- Initiating Cloud APK Build for Namma Mane Karchu ---');

  const payload = {
    additionalTrustedOrigins: [],
    appVersion: "1.0.0",
    appVersionCode: 1,
    backgroundColor: "#0B071A",
    display: "standalone",
    enableSiteSettingsShortcut: true,
    enableNotifications: false,
    includeSourceCode: false,
    fallbackType: "customtabs",
    features: {
      locationDelegation: { enabled: true },
      playBilling: { enabled: false }
    },
    host: "https://namma-mane-karchu.vercel.app",
    iconUrl: "https://namma-mane-karchu.vercel.app/icons/icon-512.png",
    launcherName: "Namma Mane",
    name: "Namma Mane Karchu",
    maskableIconUrl: "https://namma-mane-karchu.vercel.app/icons/icon-maskable-512.png",
    navigationColor: "#5F259F",
    navigationColorDark: "#0B071A",
    navigationDividerColor: "#5F259F",
    navigationDividerColorDark: "#0B071A",
    orientation: "portrait",
    packageId: "com.nammamanekarchu.familyexpenses",
    pwaUrl: "https://namma-mane-karchu.vercel.app/",
    shortcuts: [
      {
        name: "Add Expense",
        short_name: "Add",
        url: "https://namma-mane-karchu.vercel.app/?action=add",
        icons: [
          {
            sizes: "192x192",
            src: "https://namma-mane-karchu.vercel.app/icons/icon-192.png"
          }
        ]
      }
    ],
    signingMode: "new",
    signing: {
      file: null,
      alias: "nammamanekey",
      fullName: "Hemanth",
      organization: "Namma Mane Karchu",
      organizationalUnit: "Development",
      countryCode: "IN",
      keyPassword: "NmkSecretKey2026!",
      storePassword: "NmkSecretStore2026!"
    },
    splashScreenFadeOutDuration: 300,
    startUrl: "/",
    themeColor: "#5F259F",
    themeColorDark: "#0B071A",
    webManifestUrl: "https://namma-mane-karchu.vercel.app/manifest.json"
  };

  const enqueueRes = await fetch("https://pwabuilder-cloudapk.azurewebsites.net/enqueuePackageJob", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "platform-identifier": "ServerUI",
      "platform-identifier-version": "1.0.0"
    },
    body: JSON.stringify(payload)
  });

  if (!enqueueRes.ok) {
    const errText = await enqueueRes.text();
    throw new Error(`Failed to enqueue job: ${enqueueRes.status} ${enqueueRes.statusText} - ${errText}`);
  }

  const { id: jobId, accessToken } = await enqueueRes.json();
  console.log(`Job enqueued successfully! JobId: ${jobId}`);

  let completed = false;
  let attempts = 0;
  const maxAttempts = 150; // up to 5 minutes for Gradle compile

  while (!completed && attempts < maxAttempts) {
    attempts++;
    await new Promise(r => setTimeout(r, 2000));

    const pollRes = await fetch(`https://pwabuilder-cloudapk.azurewebsites.net/getPackageJob?id=${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store"
    });

    if (!pollRes.ok) {
      console.warn(`Poll warning: ${pollRes.status}`);
      continue;
    }

    const job = await pollRes.json();
    console.log(`[${attempts * 2}s] Status: ${job.status}`);

    if (job.status === "Completed") {
      completed = true;
      console.log('Build completed! Downloading package zip...');

      const zipRes = await fetch(`https://pwabuilder-cloudapk.azurewebsites.net/downloadPackageZip?id=${encodeURIComponent(jobId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store"
      });

      if (!zipRes.ok) throw new Error(`Download failed: ${zipRes.status}`);

      const buffer = Buffer.from(await zipRes.arrayBuffer());
      const zipPath = path.resolve(__dirname, 'cloud_bundle.zip');
      const extractDir = path.resolve(__dirname, 'cloud_bundle');

      fs.writeFileSync(zipPath, buffer);
      console.log(`Saved bundle zip (${(buffer.length / (1024 * 1024)).toFixed(2)} MB). Extracting...`);

      if (fs.existsSync(extractDir)) fs.rmSync(extractDir, { recursive: true, force: true });
      fs.mkdirSync(extractDir, { recursive: true });

      execSync(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force"`);

      // Search for any .apk file recursively
      function findApk(dir) {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const full = path.join(dir, file);
          const stat = fs.statSync(full);
          if (stat.isDirectory()) {
            const found = findApk(full);
            if (found) return found;
          } else if (file.endsWith('.apk')) {
            return full;
          }
        }
        return null;
      }

      const apkFile = findApk(extractDir);
      if (!apkFile) {
        throw new Error('No .apk found in extracted bundle! Listing: ' + JSON.stringify(fs.readdirSync(extractDir)));
      }

      console.log(`Found APK: ${apkFile} (${(fs.statSync(apkFile).size / (1024 * 1024)).toFixed(2)} MB)`);

      const targetDir = path.resolve(__dirname, '..', 'client', 'public', 'download');
      if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
      const targetApk = path.join(targetDir, 'namma-mane-karchu.apk');

      fs.copyFileSync(apkFile, targetApk);
      console.log(`SUCCESS! Standalone Android APK deployed to: ${targetApk}`);
      return;
    } else if (job.status === "Failed") {
      console.error('Job logs:', job.logs);
      throw new Error('Build job failed on CloudAPK server.');
    } else {
      if (job.logs && job.logs.length > 0) {
        const lastLog = job.logs[job.logs.length - 1];
        console.log(` -> ${lastLog.slice(0, 100)}`);
      }
    }
  }

  throw new Error('Timeout waiting for APK build to complete.');
}

main().catch(err => {
  console.error('Error during APK build:', err);
  process.exit(1);
});
