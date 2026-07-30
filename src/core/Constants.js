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
  // Jiggle physics
  JIGGLE_STIFFNESS: 120,      // spring constant
  JIGGLE_DAMPING: 6.0,        // damping factor
  JIGGLE_MASS: 1.0,           // virtual mass
  JIGGLE_MAX_DISPLACEMENT: 0.35,
  WAVE_SPEED: 4.0,            // propagation speed across surface
  WAVE_DECAY: 2.5,            // spatial decay of wave
  HIT_IMPULSE: 2.8,           // base impulse on slap
  HIT_IMPULSE_VARIANCE: 0.6,  // random variance
};

export const FAN_CONFIG = {
  POSITION_Z: 0.95,           // fan play-plane depth (overlaps the butt so slaps land)
  LERP_SPEED: 12,             // follow smoothness
  SLAP_THRESHOLD: 0.025,      // min velocity to trigger slap
  SLAP_COOLDOWN: 0.15,        // seconds between slaps
  HANDLE_LENGTH: 1.2,
  HANDLE_RADIUS: 0.04,
  FAN_RADIUS: 0.65,
  FAN_ANGLE: Math.PI * 0.75,  // fan spread angle
  FAN_SEGMENTS: 24,
  FAN_COLOR: 0xff6b6b,
  FAN_RIB_COLOR: 0x8b4513,
  SLAP_ROTATION: Math.PI * 0.4, // rotation on slap
  SLAP_ROTATION_SPEED: 18,
  SLAP_RETURN_SPEED: 8,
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
