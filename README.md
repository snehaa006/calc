# Calculator

One app that does everyday sums, scientific maths, graphing, equation solving, matrices, statistics and conversions. It also teaches you to manage without it: over fifty hand methods, a working abacus with lessons, and a 60-second sprint. Every number is a look and every sum is a show: press = and a random number directs a full-screen performance starring the digits you typed. Numbers have no upper limit and longer ones add twists, so there is no last show. Type your name and its letters become the number behind your own look. Built with Expo SDK 58, runs in Expo Go.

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
| `src/tricks` | Hand methods. `library.ts` has every trick, `find.ts` the search and the words people use for them, `abacus.ts` the bead rules and lessons, `drawings.tsx` the pictures |
| `src/keypad` | The keypad every tab shares. `Key.tsx` draws every keycap shape |
| `src/look` | Looks: colours, fonts, wallpapers, sprites, buddies. `recipe.ts` turns numbers into recipes and back, crosses and breeds them. `genes.ts` turns recipes into looks. `theme.ts` has the hand-made ones |
| `src/fx` | Chaos: key moves, board moves, bursts, and the show each sum puts on. `performance.ts` turns a number into a show for a sum, `Stage.tsx` and `World.tsx` draw it. `forge.ts` does the same for single key presses and `director.ts` deals them so none comes back |
| `src/screens` | One file per tab |
| `src/state` | What the app remembers between launches |

`src/engine/steps.ts` returns the line-by-line working for any calculation.

## Adding to the fun

- **A look:** add an entry to `HANDMADE` in `src/look/theme.ts`, and one more to `paint` in `SLOTS`. Tests check that its text is readable.
- **More for numbers to choose from:** add a key shape, wallpaper, head or effect pack to its list in `theme.ts`, draw it, and raise its count in `SLOTS` in `src/look/recipe.ts`. This changes which look each number gives, so shared links will look different.
- **A dance, a crash or a landing for sums:** add it to `DANCES` or `REVEALS` in `src/fx/performance.ts`, or a case in `World.tsx`, and raise its count in `PARTS`. A new twist goes in `TWIST` and is drawn in `Stage.tsx`. Tests check that every piece starts in the display and lands where it belongs.
- **An animation part:** add a function to one of the lists in `src/fx/forge.ts`. It multiplies with everything already there.
- **A subject key** on Tricks or Convert: `src/components/KeyGrid.tsx` draws them, `src/look/glyphs.tsx` has the line drawings.
- **A trick:** add an entry to `src/tricks/library.ts` with its steps and a `truth` function. The tests run it on hundreds of random numbers and compare.
- **A burst:** add an entry to `BURSTS` in `src/fx/bursts.ts`: a list of pieces and the path each follows.
- **Shared links** open the address in `SITE` in `src/state/look.ts`. Change it if the web version moves.
