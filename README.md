# aurore

Personal health coach: Apple Health data, a TypeScript server and an iOS app.

## Install the iPhone app

The app is an Expo development build, installed from the owner's Mac with a free Apple ID. CI never builds it.

### One-time setup

1. Install Xcode, Node 24 and pnpm, plug in the iPhone and accept "Trust", then from the repository root run `pnpm install --frozen-lockfile`.
2. On the iPhone, enable Developer Mode (Settings > Privacy & Security > Developer Mode, which restarts the phone): Xcode cannot use the phone as a build destination before that.
3. Generate the native project and set up signing for the free Apple ID:

   ```bash
   pnpm --filter @aurore/mobile exec expo prebuild --platform ios
   xed apps/mobile/ios
   ```

   In Xcode, select the `Aurore` target (bundle identifier `com.sliiz.aurore`), open Signing & Capabilities, keep "Automatically manage signing", sign in with the Apple ID and pick the personal team, then build once on the connected iPhone: this creates the development certificate and provisioning profile and registers the device. If iOS then refuses to open the app, trust the developer in Settings > General > VPN & Device Management. More details: <https://expo.fyi/setup-xcode-signing>.

### Install or reinstall

With the iPhone plugged in and trusted, run this single command from the repository root (when it asks, pick the iPhone in the device list):

```bash
pnpm --filter @aurore/mobile ios:device
```

It regenerates `ios/`, compiles the development build, installs it on the connected iPhone and opens it. Because the project is regenerated on every run, Expo CLI configures signing again and renews an expired free-account profile. Run the same command after 7 days to reinstall: a free Apple ID signature lasts 7 days.

If Expo CLI ever writes `ios.appleTeamId` into `apps/mobile/app.json` (it does on a Mac with several signing identities), discard that change with `git checkout -- apps/mobile/app.json` and never commit it: it would disable the signing renewal above.

This is a debug development build: it loads its JavaScript from the Metro bundler the command starts, so keep the command running and keep the iPhone on the same Wi-Fi network.

The install has not been run on a device yet (no Mac, Xcode or iPhone in CI or in this worktree): the installation and the 7-day reinstall remain unchecked until the owner tries them.

## Checks

```bash
pnpm install --frozen-lockfile && pnpm check
```
