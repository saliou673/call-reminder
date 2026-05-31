# CallRemind

A mobile app that reminds you to keep in touch with the people who matter. Set recurring reminders for your contacts and get notified when it's time to call, text, or message — through the channel that works best for each person.

## Features

- **Smart reminders** — Schedule recurring reminders per contact: weekly, monthly, every N days, or custom intervals
- **Multi-channel support** — Phone, WhatsApp, Messenger, Telegram, FaceTime, or any other channel
- **Silence hours** — Notifications are automatically held until the end of your quiet window
- **Interaction log** — Mark calls as done, missed, or postponed and keep a history
- **Native contacts sync** — Link app contacts to your phone's address book
- **Onboarding** — Guided setup on first launch

## Screenshots

<p align="center">
  <img src="screenshots/homepage.jpeg" width="22%" alt="Home" />
  <img src="screenshots/contact-details.jpeg" width="22%" alt="Contact details" />
  <img src="screenshots/new-contact.jpeg" width="22%" alt="New contact" />
  <img src="screenshots/history.jpeg" width="22%" alt="History" />
</p>

## Tech stack

- [Expo](https://expo.dev) (SDK 54) with the new architecture enabled
- [Expo Router](https://expo.github.io/router) v6 for file-based navigation
- React Native 0.81 + React 19
- TypeScript
- AsyncStorage for local persistence
- `expo-notifications` + `expo-task-manager` for scheduled push notifications
- `@gorhom/bottom-sheet` for the channel selector sheet
- `react-native-reanimated` v4 + `react-native-gesture-handler` for animations

## Getting started

### Prerequisites

- Node.js 18+
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- iOS Simulator / Android Emulator, or a physical device with the Expo Go app

### Install

```bash
git clone https://github.com/<your-username>/callRemind.git
cd callRemind
npm install
```

### Run

```bash
# Start the dev server
npm start

# iOS
npm run ios

# Android
npm run android
```

## Project structure

```
app/
  (tabs)/         # Bottom-tab screens (home, contacts, add, settings)
  contact/[id].tsx  # Contact detail screen
  add-contact.tsx   # Add / edit contact screen
  onboarding.tsx    # First-launch onboarding
components/       # Shared UI components
store/            # AsyncStorage helpers (contacts, settings)
utils/            # Notifications scheduling, recurrence logic, seed data
types/            # Shared TypeScript types
constants/        # Theme tokens
```

## Permissions

| Permission | Reason |
|---|---|
| Contacts (read) | Import contacts from your phone's address book |
| Notifications | Send reminders at the scheduled time |
| Phone / Call | Open the dialer directly from a notification |

## Contributing

Contributions are welcome. Please open an issue first to discuss significant changes.

1. Fork the repo
2. Create a branch: `git checkout -b feat/my-feature`
3. Commit your changes: `git commit -m "feat: add my feature"`
4. Push and open a pull request

## License

MIT
