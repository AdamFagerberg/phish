// Shared contracts (PLAN.md section 6). Read-only for Phase 1 agents, except where noted.

// Units: t in ms; acceleration in m/s² with gravity removed; rotation rate in rad/s
// about the device axes; pitch/roll in radians (device orientation, 0 = upright portrait).
// Signs are normalised so both platforms agree: positive rx = top of phone tipping
// away from the player (forward swing).
export type MotionSample = {
  t: number;
  ax: number; ay: number; az: number;
  rx: number; ry: number; rz: number;
  pitch: number; roll: number;
};

export type StrokeKind = 'still' | 'slow' | 'fast';
export type StrokeReading = {
  kind: StrokeKind;
  energy: number;     // 0–1, normalised and clamped
  strokeRate: number; // direction reversals per second
  stroke: boolean;    // true on the sample where a reversal completed
};
export type CastResult = { power: number }; // 0–1

export type FishModel = 'small' | 'medium' | 'large';
export type Tier = 'common' | 'uncommon' | 'rare' | 'legendary';
export type Species = { id: string; name: string; tier: Tier; model: FishModel; tint: string; minKg: number; maxKg: number };
export type Fish = { speciesId: string; weightKg: number; sizeFactor: number };

export type Phase = 'idle' | 'casting' | 'luring' | 'reeling' | 'caught' | 'escaped';
export type GameState = {
  phase: Phase;
  castPower: number;      // 0–1
  bobberDistance: number; // 0 (dock) – 1 (farthest cast)
  reelProgress: number;   // 0–1
  fish: Fish | null;
  running: boolean;       // fish run active
  // Package B may append private timer fields (bite timer, run timer, time in phase).
  // Nobody else reads those.
  phaseTime: number;      // s spent in the current phase (casting timeout, reel grace period)
  biteTimer: number;      // s until the fish bites while luring
  runTimer: number;       // s until the next fish run starts, or until the active run ends
  hookDistance: number;   // bobberDistance at the moment of the bite
};
export type GameEvent =
  | { type: 'ARM' }
  | { type: 'CAST'; power: number }
  | { type: 'TICK'; dt: number; stroke: StrokeReading } // dt in seconds
  | { type: 'CONTINUE' };
export type Rng = () => number; // uniform 0–1

export type RodPose = { pitch: number; roll: number };
// Refs, not values: the scene reads them every frame inside useFrame, so 60 Hz
// updates never re-render React.
export type SceneProps = { state: { current: GameState }; rod: { current: RodPose } };

export type CatchRecord = { speciesId: string; weightKg: number; caughtAt: number };
