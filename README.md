# aurore

Personal health coach: Apple Health data, a TypeScript server and an iOS app.

## Install the iPhone app

The iOS app is an Expo development build installed from the owner's Mac with a free Apple ID. It is not built by CI.

Prerequisites on the Mac: Xcode, Node 24, pnpm, an iPhone plugged in with "Trust" accepted, a free Apple ID, and one-time dependencies at the repo root:

```bash
pnpm install --frozen-lockfile
```

One-time Xcode signing setup for the free Apple ID: open the generated Xcode project, set the `com.sliiz.aurore` target to your personal team, and follow <https://expo.fyi/setup-xcode-signing>. Expo CLI signs development builds automatically, but a free account still needs this personal team configured once.

Then install and launch the app on the connected iPhone with a single command:

```bash
pnpm --filter @aurore/mobile ios:device
```

It prebuilds `ios/` on the Mac, compiles the development build, installs it on the connected iPhone and opens it. Running the same command again after 7 days reinstalls it (a free Apple ID signature lasts 7 days).

## Checks

```bash
pnpm install --frozen-lockfile && pnpm check
```
