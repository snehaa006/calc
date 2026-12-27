# Calculator

One app that does everyday sums, scientific maths, graphing, equation solving, matrices, statistics and conversions. Built with Expo SDK 58, runs in Expo Go.

## Run it on your phone

```bash
npm install
```

```bash
npx expo start
```

Install Expo Go, keep the phone on the same Wi-Fi as the computer, then scan the QR code (Camera on iPhone, inside Expo Go on Android). If the phone can't connect, use `npx expo start --tunnel`.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/engine` | All the maths. No UI code, covered by `npm test` |
| `src/math` | The editor and renderer for fractions, roots, powers, integrals |
| `src/keypad` | The keypad every tab shares. `Key.tsx` is the only keycap component |
| `src/screens` | One file per tab |
| `src/state` | What the app remembers between launches |
| `src/theme/theme.ts` | Every colour and font. A new look is a new `Theme` object |

`src/engine/steps.ts` returns the line-by-line working for any calculation.
