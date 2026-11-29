# Mobile app

This Expo workspace now contains a sign-in screen and a household dashboard with bill-cycle totals and recent expenses.

Run it from the repository root with `npm run dev:mobile` (or from this directory with `npm start`). Set `EXPO_PUBLIC_API_URL` to the API base URL, including `/api`, before starting Expo. For a physical device, use a reachable HTTPS deployment or your development machine's LAN address; `localhost` is only useful when the API runs on the same device.

The mobile sign-in token is currently held in memory and is cleared when the app process restarts or the user signs out.
