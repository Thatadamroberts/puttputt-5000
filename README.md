# ⛳ Putt Putt 5000

A wacky, two-player mini golf game for Android phones. Pass the phone back and forth
and battle across **9 themed holes** packed with windmills, pirate ships, ghost portals,
lava, black holes, chomping dinosaurs and one very suspicious clown.

<img src="docs/preview-dino-jungle.png" width="300" alt="Dino Jungle hole mid-shot">

**Just want to play?** Grab [`release/PuttPutt5000.apk`](release/PuttPutt5000.apk), copy it to an Android 7.0+ phone and open it.

## The course

| # | Hole | Par | Gimmick |
|---|------|-----|---------|
| 1 | 🌼 Sunny Meadow | 2 | Dogleg + bouncy flower bumpers (tutorial) |
| 2 | 🌷 Windmill Wonderland | 3 | Time your shot through the spinning windmill, or risk the side lanes and sand |
| 3 | 🏴‍☠️ Pirate Cove | 3 | Narrow bridges over the water and a sliding pirate ship |
| 4 | 🍭 Candy Kingdom | 3 | Licorice zig-zag, super-bouncy gumdrops, slippery frosting |
| 5 | 👻 Haunted Graveyard | 3 | No path to the cup, only ghost portals. Pick the right one |
| 6 | 🌋 Volcano Rush | 4 | Lava rivers, boost pads and a rolling boulder |
| 7 | 🚀 Space Station | 3 | Low-friction floor, black-hole gravity slingshot, airlock doors |
| 8 | 🦖 Dino Jungle | 4 | River current to the falls, mud pits, chomping dino jaws |
| 9 | 🤡 Clown Carnival | 4 | Spinner, pinball bumpers, a tongue-gate mouth, and prank "ear" portals |

## How to play

* **Drag back** anywhere on the screen like a slingshot, aim with the dotted line, and **let go** to putt.
  Drag back to the start to cancel.
* Players alternate shots. Both balls stay on the course, so you can **knock your rival** away (or into the cup).
* Water, lava and black holes cost **+1 stroke** and put the ball back where it was hit.
* You get at most 6 strokes per hole (a pick-up scores 7). The best score on a hole tees off first on the next one.
* 1–4 players, full 9-hole course or a quick 3-hole round. Lowest total wins.

## Project layout

```
game/      TypeScript + HTML5 Canvas game (Vite). All art and sound are generated in code, with no image or audio files.
  src/world.ts    deterministic physics (sub-stepped, kinematic obstacles, hazards, cup capture)
  src/holes.ts    the 9 hole designs (data)
  src/render.ts   renderer (cached static layer + animated layer), decor.ts for props
  src/game.ts     turns, scoring, input; ui.ts for menus/HUD; audio.ts synth SFX + music
  test/           physics unit tests + a brute-force "robot golfer" that proves every hole can be holed
android/   Native Kotlin shell: a full-screen WebView serving the bundled game via WebViewAssetLoader,
           immersive mode, keep-screen-on, haptics bridge, Android back button support
```

## Build

Requirements: Node 20+, JDK 17+, Android SDK (platform 35, build-tools 35).

```bash
cd game
npm install
npm test                # physics + solvability tests
npm run dev             # play in a desktop/mobile browser at http://localhost:5173
npm run build:android   # bundle the game into android/app/src/main/assets/www

cd ../android
echo "sdk.dir=$ANDROID_HOME" > local.properties   # if ANDROID_HOME isn't set already
./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

Install on a phone with `adb install -r app/build/outputs/apk/release/app-release.apk`, or copy the APK over and open it
(allow "install unknown apps").

The release build is signed with the Android debug key so it installs straight away. Configure your own
`signingConfig` in `android/app/build.gradle.kts` before publishing to the Play Store.

CI (`.github/workflows/android.yml`) runs the tests and uploads both APKs as a build artifact on every push.
