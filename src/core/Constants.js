// ============================================================
// Constants.js — ALL config values, balance numbers, asset paths
// ============================================================

export const WORLD = {
  BACKGROUND_COLOR: 0xffe4ec,
  FOG_COLOR: 0xffe4ec,
  FOG_NEAR: 8,
  FOG_FAR: 25,
  GROUND_COLOR: 0xffc0cb,
  GROUND_SIZE: 40,
};

export const CAMERA = {
  FOV: 50,
  NEAR: 0.1,
  FAR: 100,
  POSITION: { x: 0, y: 1.5, z: 5.5 },
  LOOK_AT: { x: 0, y: 0.7, z: 0 },
};

export const BUTT_CONFIG = {
  POSITION: { x: 0, y: 0.6, z: 0 },
  SCALE: 1.0,
  CHEEK_RADIUS: 0.85,
  CHEEK_OFFSET_X: 0.52,
  CHEEK_SEGMENTS: 48,
  CRACK_DEPTH: 0.18,
  SKIN_COLOR: 0xffcba4,
  SKIN_ROUGHNESS: 0.55,
  SKIN_METALNESS: 0.02,
  // Jiggle physics (tuned for exaggerated, satisfying feedback)
  JIGGLE_STIFFNESS: 70,       // softer spring = bigger, slower wobble
  JIGGLE_DAMPING: 3.4,        // less damping = longer jiggle
  JIGGLE_MASS: 1.0,           // virtual mass
  JIGGLE_MAX_DISPLACEMENT: 0.6,
  WAVE_SPEED: 5.0,            // propagation speed across surface
  WAVE_DECAY: 2.5,            // spatial decay of wave
  HIT_IMPULSE: 4.6,           // base impulse on slap (stronger)
  HIT_IMPULSE_VARIANCE: 0.5,  // random variance
  IMPACT_RADIUS: 0.5,         // spatial falloff radius of a hit
  BLUSH_STRENGTH: 0.7,        // how strongly hits redden the skin
  BLUSH_FADE: 0.08,           // blush fade rate per second
};

export const FAN_CONFIG = {
  POSITION_Z: 0.95,           // fan play-plane depth (overlaps the butt so slaps land)
  LERP_SPEED: 12,             // follow smoothness
  SLAP_THRESHOLD: 0.025,      // min velocity to trigger slap
  SLAP_COOLDOWN: 0.15,        // seconds between slaps
  HANDLE_LENGTH: 0.5,
  HANDLE_RADIUS: 0.04,
  FAN_RADIUS: 0.65,
  FAN_ANGLE: Math.PI * 0.75,  // fan spread angle
  FAN_SEGMENTS: 24,
  FAN_COLOR: 0xff6b6b,
  FAN_RIB_COLOR: 0x8b4513,
  // Aim: the fan face becomes the tangent plane of the butt at the contact
  // point — its normal is anti-aligned with the surface outer normal — and
  // the handle hangs naturally downward within that plane.
  AIM_LERP: 14,               // how fast the fan eases toward its aim
  AIM_DEGENERATE: 1e-4,       // tangent-plane "up" below this → use fallback
  // Slap = a lunge toward the butt (translation), clamped so it never
  // penetrates the surface. Rotation adds a small directional flourish.
  SLAP_LUNGE: 0.5,            // max lunge distance toward the butt
  SLAP_SURFACE_GAP: 0.08,     // stop this far from the butt surface
  SLAP_ROTATION: Math.PI * 0.22, // extra wrist-flick rotation on slap
  SLAP_ROTATION_SPEED: 20,
  SLAP_RETURN_SPEED: 9,
};

// Charge (蓄力): hold left button to power up. After release the power
// lingers and fades over DECAY_TIME, so several slaps stay empowered.
export const CHARGE_CONFIG = {
  MAX_TIME: 1.6,              // seconds to reach full charge
  MIN_FORCE_MULT: 1.0,        // uncharged slap multiplier
  MAX_FORCE_MULT: 3.2,        // fully-charged slap multiplier
  DECAY_TIME: 3.5,            // seconds for lingering power to fade after release
  FIRE_RATE_MIN: 20,          // fire particles/sec at zero charge
  FIRE_RATE_MAX: 160,         // fire particles/sec at full charge
  FIRE_LIFETIME: 0.6,
  FIRE_SIZE: 0.11,
  FIRE_RISE: 1.6,             // upward drift speed
  WINDUP_THRESHOLD: 0.06,     // charge below this = no bonus
};

export const COLLISION = {
  FAN_RADIUS: 0.55,
  BUTT_RADIUS: 1.1,
  DISTANCE_THRESHOLD: 1.4,
};

export const AUDIO_CONFIG = {
  MASTER_VOLUME: 0.7,
  SLAP_VOLUME: 0.9,
  SLAP_PITCH_VARIANCE: 0.15,
  JIGGLE_VOLUME: 0.3,
  COMBO_VOLUME: 0.5,
  CHARGE_VOLUME: 0.3,         // charge loop volume (kept low — a background bed)
};

export const COMBO_CONFIG = {
  WINDOW: 1.5,                // seconds to maintain combo
  MILESTONES: [5, 10, 20, 50, 100],
};

export const PARTICLES = {
  COUNT_PER_HIT: 12,
  LIFETIME: 0.8,
  SPEED: 3.0,
  SIZE: 0.06,
  GRAVITY: -6.0,
  COLORS: [0xff6b6b, 0xffa07a, 0xffd700, 0xff69b4],
};

export const COLORS = {
  SKIN: 0xffcba4,
  SKIN_BLUSH: 0xff8888,
  FAN_MAIN: 0xff6b6b,
  FAN_RIB: 0x8b4513,
  PARTICLE: 0xffd700,
  GROUND: 0xffc0cb,
  BACKGROUND: 0xffe4ec,
  TEXT: 0x333333,
  COMBO_TEXT: 0xff4444,
};

export const ASSET_PATHS = {
  // All procedural — no external assets needed
};
