<p align="center">
  <img src="assets/logo.svg" width="120" alt="Ruvo logo">
</p>

<h1 align="center">Ruvo</h1>

<p align="center">A local-first Android app for tracking money.</p>

Ruvo records income and expenses and turns them into budgets, savings goals,
recurring schedules, and simple analytics. Everything stays in a SQLite database
on your device: no account, no server, no network access. First release: 0.1.0.

## Features

### Recording and reviewing

- Add, edit, and delete transactions with a confirmation before anything is removed.
- Income and expense categories, including your own, managed from Add → Edit categories.
- History list, newest first, filterable by type, category, and date range, with text search and `#tags`.
- Transaction detail screen for a single entry, with in-app and Android system back.
- An Accounts tab for cash, credit, investment, and reserve accounts, with
  opening balances and credit limits.

### Planning

- Monthly budgets for all spending and for individual expense categories, with
  spent, remaining, and over-budget amounts; a warning at 80%, over-limit at 100%.
- Recurring transactions on daily, weekly, monthly, or yearly schedules, applied
  to history when due.
- Savings targets with deadlines, deposits, withdrawals, and the monthly amount
  needed to stay on track.

### Insights

- Dashboard: lifetime net balance, current-month income and expense totals, and
  a category breakdown, with navigation back through previous months.
- Analytics: six-month income versus expense trend, category spending
  distribution, daily average spend, and savings rate.

### Data

- CSV export of the full transaction history via Android's file picker
  (Settings → Data safety & backups).
- Versioned JSON backup and restore, with record counts shown before a restore.
- Local delta export and import with conflict handling and no cloud transport.
- Settings: system, light, or dark appearance, and the app version.

## Privacy

- All data lives in an on-device SQLite database (`ruvo.sqlite`); nothing is sent
  over a network, and there is no account, sign-in, analytics, or backend.
- Money is stored as integer paise (1 rupee = 100 paise), so no floating-point
  value ever reaches the database. Amounts display in INR with `en-IN` formatting.
- Android automatic backup is disabled, so make a manual export before
  uninstalling or replacing a device.

## Tech stack

- React Native 0.88 with TypeScript on React 19, and React Navigation 7 (bottom
  tabs plus a native stack for secondary screens).
- SQLite through a native Kotlin module in `android/`, package `com.ruvo.app`,
  minimum Android 7.0 (API 24).
- Type checking with `tsc`, CI on GitHub Actions.

## Getting started

Prerequisites: Node.js 22.13 or newer, npm, and an Android SDK with a device or emulator.

```bash
npm install
npm start        # Metro bundler
npm run android  # build and launch on the connected device or emulator
npm run typecheck
```

Release builds need signing credentials, supplied through the four `RUVO_RELEASE_*` variables.

## Project structure

```
src/
  storage/       schema, validation, and storage for each data domain
  lib/           database access, money and date helpers, filters, analytics, exports
  state/         shared transaction state
  navigation/    bottom tabs and the native stack
  components/    forms, lists, charts, icons, and shared UI primitives
  screens/       Dashboard, History, Budgets, Accounts, Add, Detail, Analytics,
                 Settings, Data, Recurring, Goals, Categories
  theme/         palettes, theme mode, spacing, typography, layout
App.tsx          providers and root navigator
index.ts         React Native root registration
android/         native Android project
```

## Releases

Signed APKs are published on the [GitHub Releases page](https://github.com/Sanjanamadhu2211/Ruvo/releases).
Feature work happens on `dev`, which produces a debug APK for pre-release testing; merges into `main` build, verify, and publish a signed release APK and
an annotated `vX.Y.Z` tag. The first release is `v0.1.0` with versionCode 1.
