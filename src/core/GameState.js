// ============================================================
// GameState.js — Centralized state singleton
// ============================================================

class GameState {
  constructor() {
    if (GameState._instance) return GameState._instance;
    GameState._instance = this;
    this.reset();
  }

  reset() {
    this.isPlaying = false;
    this.isMuted = false;
    this.score = 0;
    this.totalSlaps = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    // 解压进度 — stress relief meter
    this.stressLevel = 0;       // current meter progress (slaps)
    this.reliefStage = 1;       // 解压等级, levels up when meter fills
  }
}

export const gameState = new GameState();
