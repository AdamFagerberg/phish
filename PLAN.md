# Phish — build plan

A motion-controlled fishing game for iOS and Android. React Native + Expo. You play entirely by moving the phone: swing to cast, sway slowly to work the bobber, shake fast to reel in. Haptics tell you when a fish bites and how big it is.

This document is the handoff: an orchestrator can give each work package in section 7 to a separate agent.

## Status

**Done and merged to `main`:** Phase 0 (scaffold), Phase 1 (motion, game logic, haptics, scene + UI, store + catch log) and Phase 2 (integration). The game is playable end to end. `main` passes type-check and tests, and both platform bundles export.

**Verified so far:** only on the `Pixel_9a` Android emulator, using the dev-only simulated motion controls on the game screen ("sim on", cast buttons, hold slow / hold fast). Frame rate there was 30–42 fps on the Mac's GPU, which is not a phone measurement. Nothing has run on a physical phone, and nothing has run on iOS since the Phase 0 spike.

**Next: Phase 3, on-device tuning.** This needs a person with a physical phone. Run `npx expo start`, open in Expo Go, leave "sim off".

Checklist:
- [ ] **Android sensor rate.** Debug → Motion: the readout counts callbacks, so judge by feel — if a flick never casts and fast shaking never reads `fast`, Expo Go lacks `HIGH_SAMPLING_RATE_SENSORS` (about 5 Hz data) and Android needs a development build.
- [ ] iOS: the motion prompt appears after "Let's fish"; denying it still lets you play.
- [ ] Full loop on iPhone and Android: flick to cast, slow sway gives a tick per stroke, bite burst then fight pulses, shake to land; the catch is in the log after a restart.
- [ ] Cast triggers on a deliberate flick and never by accident; rod recoil does not trigger a second cast.
- [ ] Slow sway and fast shake are reliably told apart (diagonal swaying can miscount).
- [ ] Rod follows phone pitch and roll with the right signs on both platforms.
- [ ] With eyes closed, a small, medium and large fish are distinguishable by feel.
- [ ] The bite burst finishes before the fight pulses start; a fish run changes the haptics and turns the meter red.
- [ ] Android: the success / fail buzz is felt after a catch or escape (if cut off, raise `RESULT_HAPTIC_DELAY_MS` in `src/game/useGame.ts`).
- [ ] The largest legendary is hard but landable in under about 20 s. First knobs: `REEL_GAIN_PER_SEC` in `src/game/tuning.ts` and the energy normalisation in `src/motion/tuning.ts`.
- [ ] Backgrounding mid-fight silences the phone and returns to idle on resume.
- [ ] Frame rate of the full scene (Debug → Scene shows fps). If low, cut first: sea shader foam layers, the 72×72 sea plane, un-instanced clouds / palms / planks.
- [ ] Icon and splash in a real build (Expo Go does not show them).

Known loose ends:
- The debug screens (`app/debug/*`) are still reachable by deep link in a release build; only the link is hidden. Add a redirect in `app/debug/_layout.tsx` before release.
- A lure tick also fires on a fast stroke that spooks the fish.
- The largest caught fish covers most of the island and the rod crosses its corner; the rod tip shows a slight kink under full load.
- Fish models are placeholders (open decision 2).

## 1. Assumptions and decisions

These are defaults chosen to keep the build small. Section 9 lists the ones worth a human confirming before work starts.

| Topic | Decision |
|---|---|
| Framework | Latest stable Expo SDK via `create-expo-app`, TypeScript, expo-router |
| Orientation | Portrait only, locked |
| Accounts / backend | None. No network calls at all |
| Storage | Zustand store persisted to AsyncStorage |
| Motion input | `DeviceMotion` from `expo-sensors` at 60 Hz (gravity-free acceleration + rotation rate) |
| Haptics | `expo-haptics` pulse trains on iOS, `Vibration` patterns on Android, behind one interface |
| Rendering | Real-time 3D: three.js through `@react-three/fiber/native` on `expo-gl`, toon-shaded. Plain RN views on top for UI |
| Art | 3D cel-shaded toon style inspired by The Wind Waker HD. Everything is code-generated geometry and shaders, including three placeholder fish (small, medium, large) |
| Dev loop | Expo Go on physical phones. Simulators have no accelerometer and no haptics |
| Out of scope (v1) | Sound, shop/upgrades, multiple locations, leaderboards, settings screen, tablets |

## 2. Game loop

One screen runs a state machine:

```
IDLE → CASTING → LURING → REELING → CAUGHT ─┐
  ▲       │         │         │             │
  │       ▼         ▼         ▼             │
  └──── (weak cast) (bobber   ESCAPED ──────┤
  └──────────────── reaches shore) ◄────────┘
```

| State | Player does | Game does | Exit |
|---|---|---|---|
| IDLE | Holds phone upright, taps "Ready" | Shows rod at rest | Tap arms the cast |
| CASTING | Swings phone back, then forward | Tracks back-swing then forward-swing; peak forward speed = cast power | Forward swing detected → bobber flies out, lands at distance ∝ power. Power below the minimum, or no swing in 5 s → IDLE |
| LURING | Sways phone slowly back and forth | Each slow stroke pulls the bobber slightly closer and shortens the bite timer. Fast movement spooks fish (bite timer resets). Light haptic tick per stroke | Bite timer fires → REELING. Bobber reaches shore → IDLE |
| REELING | Shakes phone back and forth fast | Bite haptic burst, then continuous pulsing. Shake energy raises a reel-progress meter; the fish drags it back down | Progress 100% → CAUGHT. Progress 0% → ESCAPED |
| CAUGHT | Taps to continue | Shows fish card (species, weight, "new record" flag), saves to log | Tap → IDLE |
| ESCAPED | Taps to continue | "It got away" + one sharp haptic | Tap → IDLE |

There is deliberately no separate "set the hook" step: the bite goes straight into reeling, and a player who doesn't react loses the fish because progress drains to zero.

### Fish

- A fish is rolled when LURING starts: `{ speciesId, weightKg, sizeFactor }`.
- `sizeFactor` is 0–1, drawn from a skewed distribution (most fish small, few huge). Longer casts shift the distribution upward, so cast power matters.
- 8 species in 4 rarity tiers (common ×3, uncommon ×2, rare ×2, legendary ×1). Each species has a weight range; `sizeFactor` picks the tier first, then the weight inside the species' range.
- Each species has a `model` (`small` / `medium` / `large`) and a tint colour. Eight species share the three placeholder models; the tint and the weight tell them apart for now.
- `sizeFactor` drives everything the player feels:

| Effect | Small (0) | Large (1) |
|---|---|---|
| Bite burst duration | 300 ms | 1500 ms |
| Pulse style (iOS) | Light | Heavy |
| Pulse interval while reeling | 180 ms | 50 ms |
| Progress gained per unit of shake | 1.0× | 0.35× |
| Progress drain per second | 4% | 18% |
| "Runs" (2 s bursts of double drain + frantic haptics) | none | every 3–5 s |

All numbers above are starting values and will be changed during on-device tuning. Every tunable number lives in a `tuning.ts` file, one per package so parallel agents never edit the same file: `src/game/tuning.ts`, `src/motion/tuning.ts`, `src/haptics/tuning.ts`.

## 3. Motion input

Subscribe once to `DeviceMotion` at 16 ms. Use `acceleration` (gravity removed), `rotationRate`, and `rotation` (device orientation, which drives the on-screen rod). Everything below is pure functions over a stream of samples so it can be unit-tested with synthetic traces.

**Cast detector.** Phone held upright in portrait. A cast is a pitch rotation backward (rotation rate around the device x-axis beyond a threshold) followed within 800 ms by a forward rotation beyond a higher threshold. Power = peak forward rotation rate, clamped and normalised to 0–1. Thresholds must be reachable with a wrist flick, not a full-arm throw.

**Stroke analyser** (shared by LURING and REELING). Over a sliding 1 s window:
- `energy`: low-pass filtered magnitude of acceleration, normalised and clamped to 0–1 (1 = a hard shake) so game logic never deals in raw sensor units.
- `strokeRate`: direction reversals per second on the dominant axis.
- Classified as `still` / `slow` (about 0.5–1.5 Hz, low energy) / `fast` (above about 2.5 Hz, high energy).

LURING rewards `slow` and punishes `fast`. REELING converts `energy` while `fast` into progress.

**Platform notes**
- iOS needs `NSMotionUsageDescription` — set through the `expo-sensors` config plugin (`motionPermission`). Request permission on first launch with a short explainer.
- Android axis signs and units can differ from iOS for `DeviceMotion`; normalise in the sensor adapter and verify on a real device of each platform.
- Keep the screen awake during play (`expo-keep-awake`).

## 4. Haptics

Neither `expo-haptics` nor RN `Vibration` exposes a continuous amplitude control, so "bigger fish" is expressed through **pulse style, pulse rate, burst length and irregularity**.

One module, `src/haptics/`, exposes:

```ts
tick(): void                         // lure stroke feedback
bite(sizeFactor: number): void       // one-off burst when the fish strikes
startFight(sizeFactor: number): void // looping pulse train while reeling
setRun(active: boolean): void        // frantic mode during a fish run
stop(): void
success(): void
fail(): void
```

- iOS: timer-driven `Haptics.impactAsync` calls; style and interval come from `sizeFactor`. Add `Vibration.vibrate()` (the long system buzz) to the bite burst for large fish.
- Android: `Vibration.vibrate(pattern, repeat)` with on/off durations derived from `sizeFactor`.
- `stop()` must be called on every state exit and when the app backgrounds.

If device testing shows this isn't expressive enough, the fallback is a native haptics library with true intensity control (Core Haptics / `VibrationEffect` amplitudes). That requires a development build instead of Expo Go, so it is not the starting point.

## 5. Graphics plan

A real-time 3D scene, cel-shaded in the spirit of The Wind Waker HD. The style is the reference; every model and design is original — no characters, creatures, symbols or UI from the game.

### Scene

First-person camera standing on a wooden dock, looking out to sea.

- **Sky**: gradient dome, sun, 3–4 puffy clouds drifting.
- **Horizon**: one small green island with palm trees, far enough to never need detail.
- **Sea**: a large plane with a custom toon water shader, gentle vertex waves.
- **Dock**: a few planks and posts at the bottom of the view.
- **Rod**: held in the lower right, attached to the camera rig.
- **Bobber and line**: the bobber is a real object in the world; a cast sends it away from the camera in an arc.

### Why 3D makes it feel better

- **The rod follows the phone.** Device pitch and roll drive the rod in real time, so the swing you make is the swing you see.
- **Real depth.** The cast flies out into the scene and the fish is dragged back toward you, instead of an icon sliding on a flat picture.
- **Camera reacts.** A small kick on cast release, a pull toward the water on the bite, shake and tilt during fish runs — all scaled by `sizeFactor`.
- **The catch is a moment.** The fish bursts out of the water toward the camera and hangs there behind the catch card.

### Style rules

- **Toon shading.** `MeshToonMaterial` with a two-step ramp: one lit tone, one hard-edged shadow tone. One fixed directional light from the upper left.
- **Flat colours, no textures.** Colour comes from material or vertex colours. This also avoids texture-loading problems on native GL.
- **Low-poly, chunky, exaggerated shapes.** Smooth-shaded so the toon ramp gives clean bands. Oversized eyes on the fish.
- **Bright, saturated, sunny palette** (below).
- **Stylised sea.** Flat deep blue with crisp white foam lines that scroll, a white foam edge around anything touching the surface, and foam rings instead of realistic ripples.
- **Stylised effects.** Clouds are clusters of spheres with a flat shadow underside. Splashes are curled white meshes that pop in and shrink away rather than fade.
- **Cheap rendering.** No real-time shadow maps (blob shadows instead), no post-processing chain. Glow around the sun is a sprite.

| Role | Lit | Shadow |
|---|---|---|
| Sky top / horizon | `#2E9BF0` / `#BFE9FF` | — |
| Clouds | `#FFFFFF` | `#CFE6F7` |
| Sea near / far | `#1FA3E0` / `#0B5FB0` | foam `#FFFFFF` |
| Island grass | `#5CC84A` | `#2F8F3A` |
| Sand / dock wood | `#F2D58A` / `#B9783A` | `#D4A95A` / `#7E4A22` |
| Rod | `#8A5A2B` | `#5B3817` |
| Bobber | `#F03A2E` + `#FFFFFF` | `#B3221A` / `#D9DDE3` |
| UI ink / panel | `#1B2F4B` / `#FFF6DC` | — |

### Assets

| Asset | How it is made | Notes |
|---|---|---|
| Sky dome, sun, clouds | Code (three.js geometry) | |
| Island, palms | Code (cones, spheres, bent cylinders) | Seen only from far away |
| Dock | Code (boxes, cylinders) | |
| Rod | Code (tapered segments) | Segmented so it can bend under load |
| Bobber | Code (two-colour sphere + stem) | |
| Sea | Custom GLSL shader on a plane | Foam lines, depth tint, vertex waves |
| Line | Code (thin tube along a curve) | Sags when slack, straight and jittering when taut |
| Splash, foam rings, fish shadow | Code + small shaders | |
| 3 placeholder fish: small, medium, large | Code (a few primitives each: body, tail, fins, eyes), under ~300 triangles | Distinct silhouettes per size. Tinted per species. Tail wiggled in code. Replaced by proper models later |
| App icon, splash | PNG 1024², simple bobber-on-sea graphic | Placeholder quality is fine for v1 |
| UI icons (log, back, trophy) | SVG | |

Every asset in v1 is produced by agents writing code. There are no model files yet.

### Animation per state

| State | Motion |
|---|---|
| IDLE | Rod follows phone tilt, sea and clouds move |
| CASTING | Rod tracks the swing; on release the bobber flies an arc out to sea, camera kicks, splash on landing |
| LURING | Bobber bobs on the waves; foam ring on each stroke; fish shadow under the surface circles closer as the bite timer runs down |
| REELING | Bobber yanked under, line taut, rod bent by `sizeFactor`, camera pulled toward the water and shaking during runs, fish shadow thrashing and getting nearer |
| CAUGHT | Fish leaps out toward the camera, freezes mid-air, card slides up |
| ESCAPED | Line snaps slack, rod springs back, single foam ring |

### UI screens

- **Game** — the scene, one contextual hint line ("Swing to cast", "Sway slowly…", "Reel! Reel!"), reel-progress meter, button to the log.
- **Catch log** — grid of the 8 species, each a flat 2D fish silhouette (one shape per model size, `react-native-svg`) in the species tint, blacked out until caught; biggest weight per species; total catches. No 3D in the log.
- **First launch** — motion permission explainer and a "hold on tight, mind your surroundings" note.

## 6. Project structure and contracts

```
app/
  _layout.tsx
  index.tsx            # Game screen (Phase 2)
  log.tsx              # Catch log (F)
  debug/
    index.tsx          # links to the three debug screens (Phase 0)
    motion.tsx         # (A)
    haptics.tsx        # (C)
    scene.tsx          # (D)
src/
  game/
    types.ts           # shared contracts (Phase 0)
    species.ts         # the 8 species (Phase 0)
    tuning.ts          # game numbers (B)
    fish.ts            # rollFish() (B)
    machine.ts         # pure reducer (B)
    useGame.ts         # wires sensors + machine + haptics + store (Phase 2)
  motion/
    tuning.ts
    sensor.ts          # DeviceMotion subscription, platform normalisation
    castDetector.ts    # pure
    strokeAnalyser.ts  # pure
  haptics/
    tuning.ts
    index.ts           # interface in section 4
  scene/
    Scene.tsx          # R3F canvas, props: SceneProps
    objects/           # Sea, Sky, Island, Dock, Rod, Bobber, Line, Fish, effects
    materials/         # toon ramp, water shader
  store/
    catches.ts         # zustand + AsyncStorage
  ui/                  # hint text, meter, fish card
assets/
```

### Shared contracts

`src/game/types.ts` and `src/game/species.ts` are written in Phase 0 and are read-only for Phase 1 agents, with one exception noted below.

```ts
// Units: t in ms; acceleration in m/s² with gravity removed; rotation rate in rad/s
// about the device axes; pitch/roll in radians (device orientation, 0 = upright portrait).
// Signs are normalised so both platforms agree: positive rx = top of phone tipping
// away from the player (forward swing).
type MotionSample = {
  t: number;
  ax: number; ay: number; az: number;
  rx: number; ry: number; rz: number;
  pitch: number; roll: number;
};

type StrokeKind = 'still' | 'slow' | 'fast';
type StrokeReading = {
  kind: StrokeKind;
  energy: number;     // 0–1, normalised and clamped
  strokeRate: number; // direction reversals per second
  stroke: boolean;    // true on the sample where a reversal completed
};
type CastResult = { power: number }; // 0–1

type FishModel = 'small' | 'medium' | 'large';
type Tier = 'common' | 'uncommon' | 'rare' | 'legendary';
type Species = { id: string; name: string; tier: Tier; model: FishModel; tint: string; minKg: number; maxKg: number };
type Fish = { speciesId: string; weightKg: number; sizeFactor: number };

type Phase = 'idle' | 'casting' | 'luring' | 'reeling' | 'caught' | 'escaped';
type GameState = {
  phase: Phase;
  castPower: number;      // 0–1
  bobberDistance: number; // 0 (dock) – 1 (farthest cast)
  reelProgress: number;   // 0–1
  fish: Fish | null;
  running: boolean;       // fish run active
  // Package B may append private timer fields (bite timer, run timer, time in phase).
  // Nobody else reads those.
};
type GameEvent =
  | { type: 'ARM' }
  | { type: 'CAST'; power: number }
  | { type: 'TICK'; dt: number; stroke: StrokeReading } // dt in seconds
  | { type: 'CONTINUE' };
type Rng = () => number; // uniform 0–1

type RodPose = { pitch: number; roll: number };
// Refs, not values: the scene reads them every frame inside useFrame, so 60 Hz
// updates never re-render React.
type SceneProps = { state: { current: GameState }; rod: { current: RodPose } };

type CatchRecord = { speciesId: string; weightKg: number; caughtAt: number };
```

Module APIs each package must export:

```ts
// src/motion
subscribeMotion(onSample: (s: MotionSample) => void): () => void  // returns unsubscribe
createCastDetector(): { push(s: MotionSample): CastResult | null; reset(): void }
createStrokeAnalyser(): { push(s: MotionSample): StrokeReading; reset(): void }

// src/game
initialState: GameState
reduce(state: GameState, event: GameEvent, rng: Rng): GameState   // pure
rollFish(castPower: number, rng: Rng): Fish

// src/haptics — the functions listed in section 4

// src/store
useCatches  // zustand hook: { records: CatchRecord[]; addCatch(r: CatchRecord): void }
bestBySpecies(records): Record<string, number>  // speciesId → heaviest kg
```

Side effects are not in the reducer. Phase 2 fires haptics and saves catches by comparing the state before and after each `reduce` call (phase changes, `running` flips) and calls `haptics.tick()` when a `StrokeReading` has `stroke: true` during LURING.

### Rules for parallel agents

- Stay inside the directories your package owns. Never edit another package's files, `types.ts`, `species.ts`, `package.json` or `app.json`.
- No new dependencies. Phase 0 installs everything; if something is truly missing, stop and report it.
- Debug screens use plain buttons and steppers, not a slider library.
- Work on your own branch (`feat/<package>`) in your own git worktree, branched from `main`. Commit there; never commit to `main` or push to it.
- The orchestrator opens a pull request per package, a separate review agent reviews it and fixes real faults on the branch, and it is merged once type-check and tests pass.
- Finish with `npx tsc --noEmit` and `npm test` passing for the whole repo.

## 7. Work packages

Phase 0 is sequential. Phase 1 packages are independent — each owns its own directory and codes against `types.ts`. Phase 2 is a single agent.

### Phase 0 — Scaffold (1 agent)
- `create-expo-app` with TypeScript and expo-router; install expo-sensors, expo-haptics, expo-keep-awake, expo-gl, three, @react-three/fiber, react-native-svg, zustand, async-storage (via `npx expo install` so versions match the SDK).
- `app.json`: portrait lock, motion permission string, app name.
- Create the folder tree, `types.ts`, `species.ts`, empty `tuning.ts` files, `app/debug/index.tsx`, Jest config (`jest-expo`), `git init`.
- **3D spike** at `app/debug/scene.tsx`: a toon-shaded, lit, rotating mesh. Library versions for 3D on React Native move fast — check the current react-three-fiber and expo-gl docs for the SDK in use rather than assuming. If it won't run in Expo Go, switch to a development build now and record that in section 1.
- **Done when (agent):** `npx tsc --noEmit` and `npm test` pass; the JS bundle exports for iOS and Android; the spike renders on an iOS simulator or Android emulator.
- **Done when (human):** the spike holds 60 fps in Expo Go on a physical iPhone and a physical mid-range Android phone.

### Phase 0 findings (read before Phase 1)

Phase 0 is done: Expo SDK 58, React 19.3, React Native 0.88, `@react-three/fiber` 9.8 (import from `@react-three/fiber/native`), three 0.187. The 3D spike runs in Expo Go, so no development build is needed. Frame rate on physical phones is still unverified.

- **three is aliased to its ES module** in `metro.config.js` and in the Jest config, because the CommonJS build crashes Hermes. Always `import ... from 'three'`; never import from `three/build/...` or change those configs.
- **On the iOS simulator the canvas looks blank unless the JS loop waits for the GL thread.** The spike in `app/debug/scene.tsx` calls `gl.getContext().getError()` once per frame for this. The real scene needs the same call to be visible on a simulator; gate it behind `__DEV__`. The simulator renders in software at a few fps, which says nothing about device performance.
- **No reanimated, gesture-handler or expo-image.** They were removed from the template. Animate UI with RN `Animated`; animate 3D inside `useFrame`.
- Routes live in root `app/`. The `@/*` import alias points at `src/*`. `npm test` runs Jest, `npm run typecheck` runs the type-check.
- `MeshToonMaterial` without a `gradientMap` already gives a hard two-tone ramp. A 2×1 `DataTexture` ramp with `NearestFilter` also works when a custom split is wanted.
- A fresh worktree has no `node_modules`; run `npm ci` first.
- To view a screen, use an Android emulator, not the iOS simulator: the emulator renders GL on the host GPU, while the iOS simulator draws it in software at a few fps. Boot an AVD (for example `Pixel_9a`), start your own Metro on a free port (not 8081 or 8085), open the app in Expo Go there, and stop only the Metro you started. Never shut down, erase or reboot a device another session is using. Emulator frame rate is still not a phone measurement.

### Phase 1 — Parallel (5 agents)

| # | Package | Owns | Done when |
|---|---|---|---|
| A | Motion | `src/motion/` | Unit tests with synthetic traces: a back-then-forward swing yields one cast with sensible power; a still phone yields none; 1 Hz sine classifies `slow`, 4 Hz classifies `fast`. Plus `app/debug/motion.tsx` showing live values and classifications |
| B | Game logic | `src/game/fish.ts`, `machine.ts`, `tuning.ts` | Unit tests cover every transition in section 2; 10 000 seeded `rollFish()` calls match the intended tier distribution; big fish need measurably more energy to land than small ones |
| C | Haptics | `src/haptics/` | Interface from section 4 implemented for both platforms; `app/debug/haptics.tsx` with a size stepper and a button for each call; `stop()` reliably silences everything |
| D | Scene | `src/scene/`, `src/ui/`, `app/debug/scene.tsx` | First the world: sky, island, dock, sea shader, toon materials, camera rig. Then gameplay objects: rod, bobber, line, effects, and the three placeholder fish behind one `<Fish model tint />` component. `Scene` renders every phase from refs; `app/debug/scene.tsx` has steppers for phase, distance, progress, sizeFactor, rod pitch/roll. UI pieces (hint line, progress meter, fish card) built as plain components |
| F | Store + log screen | `src/store/`, `app/log.tsx` | Catches persist across app restarts; log shows silhouettes vs caught, record weight per species. Store logic unit-tested |

All five follow the rules for parallel agents in section 6. D is the largest package by far.

### Phase 2 — Integration (1 agent)
- `useGame.ts`: sensor → detectors → reducer → haptics side-effects → store on CAUGHT.
- Game screen, first-launch permission flow, feed live phone pitch/roll to the rod, app icon and splash, pause and `haptics.stop()` on app background.
- **Done when (agent):** type-check, tests and both platform bundles pass; the game screen renders on a simulator and the loop can be stepped through with injected events.
- **Done when (human):** a full cast → lure → reel → catch loop runs on a physical iPhone and a physical Android phone, and the catch shows up in the log after restart.

### Phase 3 — On-device tuning (human + 1 agent)
Agents cannot swing a phone. A person plays; an agent adjusts `tuning.ts`. Checklist:
- Cast triggers on a deliberate flick and never by accident.
- Slow sway and fast shake are reliably told apart.
- With eyes closed, a small, medium and large fish are distinguishable by feel.
- A legendary fish is hard but landable in under about 20 s of shaking.
- Behaviour matches between iOS and Android.

## 8. Risks

| Risk | Mitigation |
|---|---|
| Haptics feel too similar across fish sizes, especially on Android where motors vary a lot | Debug screen in package C; native-haptics fallback noted in section 4 |
| Gesture thresholds feel different per device and per person | All thresholds in `tuning.ts`; debug screen in package A; Phase 3 on at least two devices |
| Sensor axes/units differ between platforms | Normalised in one adapter file, verified on both platforms in Phase 2 |
| Someone throws their phone | Thresholds tuned for wrist flicks; first-launch warning |
| 3D on React Native is less mature than 2D: library/SDK version mismatches, GL quirks on Android | Phase 0 spike on real devices before any other work; no textures, no post-processing, no shadow maps |
| Frame rate drops on older Android phones, which also makes motion input feel laggy | Low-poly budget, one light, scene reads refs instead of re-rendering React, 60 fps check on a mid-range device |
| Placeholder fish make the catch moment underwhelming | Accepted for now; fish sit behind one component so real models drop in without touching game logic |
| Agents can't verify motion or haptics themselves | Pure logic with trace-based tests; anything needing feel is explicitly a Phase 3 human task |

## 9. Open decisions

Defaults are in place for all of these; change them before Phase 0 if you disagree.

1. **3D** — decided: real-time 3D, cel-shaded, inspired by The Wind Waker HD.
2. **Final fish models** — deferred. v1 ships three code-built placeholders. When real models are wanted (3D artist or a licensed low-poly pack), add GLB loading and swap them in inside the `Fish` component.
3. **Sound** — out of scope by default. Splash and reel sounds would add a lot of feel for little work (`expo-audio`).
4. **Cast distance biases fish size** — on by default so that casting well matters.
5. **Number of species** — 8.
