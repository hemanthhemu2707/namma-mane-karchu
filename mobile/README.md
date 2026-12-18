# Namma Mane Karchu on Expo

The existing Expo app opens the family tracker in an incognito WebView. Sign-in and household actions run on the same origin as the PWA. The native bridge supplies only a device token and approved notification destinations. The website never sends a password or bearer token to the bridge. On native builds the bearer token uses session storage.

Run `npm run dev:mobile` from the repository root. The default origin is https://namma-mane-karchu.vercel.app. For isolated development set `EXPO_PUBLIC_API_URL` to a trusted deployment of the full app ending in `/api`. Run `npx tsc --project mobile --noEmit` from the root, then `npx expo export --platform all` from this folder to check both bundles.

## Release and device checks

Keep the current Expo slug and Android application ID. Use the existing signing identity. The Android APK already served under /download is a separate hosted-site wrapper. An Expo export does not replace or sign that APK.

Use the existing EAS project ID from the build environment or `EXPO_PUBLIC_EAS_PROJECT_ID`. The native build needs APNs and FCM credentials, the registered iOS bundle identifier, Android provider configuration and the corresponding signing profiles. If Expo push security is enabled, configure EXPO_ACCESS_TOKEN on the API only. Use a signed build on a physical device.

On a test account, open Profile, enable notifications, then select Test this device. Verify foreground display, background display, tapping after a cold start, denial, turning alerts off and signing out. Check UPI handoff and file uploads on both platforms. For iPhone web push install from Safari with Share → Add to Home Screen and open the Home Screen icon on iOS 16.4 or later.
