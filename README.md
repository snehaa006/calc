# Calculator

One app that does everyday sums, scientific maths, graphing, equation solving, matrices, statistics and conversions. It also teaches you to manage without it: over fifty hand methods, a working abacus with lessons, and a 60-second sprint. It wears seven looks, grows a new one for each person it is passed to, and never animates the same way twice in a row. Built with Expo SDK 58, runs in Expo Go.

## Run it on your phone

```bash
npm install
```

```bash
npx expo start
```

Install Expo Go, keep the phone on the same Wi-Fi as the computer, then scan the QR code (Camera on iPhone, inside Expo Go on Android). If the phone can't connect, use `npx expo start --tunnel`.

## Browser extension

```bash
npm run extension
```

This makes `dist/extension`. In Chrome, Edge or Brave open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick that folder. The name, version and icons live in `extension/`. To publish it, zip the contents of `dist/extension` and upload that to the Chrome Web Store. Raise `version` in `extension/manifest.json` each time.

## Website

```bash
npm run site
```

This makes `dist/site`, ready for any static host.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/engine` | All the maths. No UI code, covered by `npm test` |
| `src/math` | The editor and renderer for fractions, roots, powers, integrals |
| `src/tricks` | Hand methods. `library.ts` has every trick, `abacus.ts` the bead rules and lessons, `drawings.tsx` the pictures |
| `src/keypad` | The keypad every tab shares. `Key.tsx` draws every keycap shape |
| `src/look` | Looks: colours, fonts, wallpapers, sprites, buddies. `theme.ts` has the hand-made ones, `genes.ts` grows personal ones |
| `src/fx` | Chaos: key moves, board moves, bursts, and the shows before an answer. `director.ts` decides what plays |
| `src/screens` | One file per tab |
| `src/state` | What the app remembers between launches |

`src/engine/steps.ts` returns the line-by-line working for any calculation.

## Adding to the fun

- **A look:** add a `build(...)` line to `LOOKS` in `src/look/theme.ts`. Tests check that its text is readable.
- **A key move:** add a function to `MOVES` in `src/fx/moves.ts`. It joins the shuffle by itself.
- **A trick:** add an entry to `src/tricks/library.ts` with its steps and a `truth` function. The tests run it on hundreds of random numbers and compare.
- **A burst:** add an entry to `BURSTS` in `src/fx/bursts.ts`: a list of pieces and the path each follows.
- **Shared links** open the address in `SITE` in `src/state/look.ts`. Change it if the web version moves.
