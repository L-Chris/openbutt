// ============================================================
// HUD.js — DOM overlay: combo popups, relief meter, mute toggle
// ============================================================

import { eventBus, Events } from '../core/EventBus.js';
import { gameState } from '../core/GameState.js';
import { COMBO_CONFIG } from '../core/Constants.js';

const RELIEF_PER_STAGE = 30; // slaps to fill one stage of the meter

export class HUD {
  constructor() {
    this._build();
    this._bindEvents();
  }

  _build() {
    const root = document.getElementById('hud');

    root.innerHTML = `
      <div class="start-overlay" id="start-overlay">
        <div class="start-emoji">🪭</div>
        <div class="start-title">SLAP!</div>
        <div class="start-sub">3D Butt Slap · Stress Reliever</div>
        <p class="start-how">Move your mouse to swing the fan and slap the butt.<br />Hold the button to charge up a mighty slap.</p>
        <div class="start-btn">TAP TO START</div>
      </div>

      <div class="hud-top">
        <div class="hud-brand">
          <span class="hud-title">SLAP!</span>
          <span class="hud-sub">BUTT SLAP · STRESS RELIEVER</span>
        </div>
        <div class="hud-right">
          <div class="slap-counter">
            <span class="slap-num" id="slap-num">0</span>
            <span class="slap-label">SCORE</span>
          </div>
          <button class="mute-btn" id="mute-btn" aria-label="Toggle sound">🔊</button>
        </div>
      </div>

      <div class="combo-layer" id="combo-layer"></div>

      <div class="charge-wrap" id="charge-wrap">
        <div class="charge-track">
          <div class="charge-fill" id="charge-fill"></div>
        </div>
        <span class="charge-label">CHARGE</span>
      </div>

      <div class="hud-bottom">
        <div class="relief-meter">
          <div class="relief-head">
            <span class="relief-title">RELIEF</span>
            <span class="relief-stage" id="relief-stage">Lv.1</span>
          </div>
          <div class="relief-track">
            <div class="relief-fill" id="relief-fill"></div>
            <div class="relief-shine"></div>
          </div>
        </div>
        <p class="hud-hint">Move to swing the fan · Hold to charge, release for a bigger slap</p>
      </div>
    `;

    this._slapNum = document.getElementById('slap-num');
    this._reliefFill = document.getElementById('relief-fill');
    this._reliefStage = document.getElementById('relief-stage');
    this._comboLayer = document.getElementById('combo-layer');
    this._muteBtn = document.getElementById('mute-btn');
    this._chargeWrap = document.getElementById('charge-wrap');
    this._chargeFill = document.getElementById('charge-fill');
    this._startOverlay = document.getElementById('start-overlay');

    this._muteBtn.addEventListener('click', () => {
      eventBus.emit(Events.AUDIO_MUTE_TOGGLE);
    });

    // Start gate: the first tap is a user gesture, which unlocks the Web
    // Audio context (browsers block audio until a gesture). It also hands
    // pointer control over to the canvas by removing the overlay.
    if (this._startOverlay) {
      const start = () => {
        if (!this._startOverlay) return;
        const ov = this._startOverlay;
        this._startOverlay = null;
        ov.classList.add('hidden');
        ov.addEventListener('transitionend', () => ov.remove(), { once: true });
      };
      this._startOverlay.addEventListener('pointerdown', start);
    }
  }

  _bindEvents() {
    eventBus.on(Events.BUTT_HIT, ({ force, chargeMult }) => {
      gameState.totalSlaps++;
      gameState.stressLevel++;

      // Score: a plain slap is +1; a charged slap scores much more.
      const cm = chargeMult || 1;
      const points = cm > 1.05 ? Math.round(cm * 2) : 1;
      gameState.score += points;

      // Combo bookkeeping
      gameState.combo++;
      gameState.comboTimer = COMBO_CONFIG.WINDOW;
      gameState.maxCombo = Math.max(gameState.maxCombo, gameState.combo);

      this._slapNum.textContent = gameState.score;
      this._popSlapNum();
      if (points > 1) this._spawnComboText(`+${points}`, 'combo-score');

      // Relief meter
      const stageProgress = (gameState.stressLevel % RELIEF_PER_STAGE) / RELIEF_PER_STAGE;
      const stage = Math.floor(gameState.stressLevel / RELIEF_PER_STAGE) + 1;
      this._reliefFill.style.width = `${Math.max(4, stageProgress * 100)}%`;

      if (stage !== gameState.reliefStage) {
        gameState.reliefStage = stage;
        this._reliefStage.textContent = `Lv.${stage}`;
        this._reliefStage.classList.remove('level-up');
        void this._reliefStage.offsetWidth; // restart animation
        this._reliefStage.classList.add('level-up');
        eventBus.emit(Events.AUDIO_PLAY_COMBO, stage);
        this._spawnComboText(`RELIEF Lv.${stage}!`, 'combo-milestone');
      }

      // Combo popup on milestones
      if (COMBO_CONFIG.MILESTONES.includes(gameState.combo)) {
        this._spawnComboText(`${gameState.combo} COMBO!`, 'combo-big');
        eventBus.emit(Events.AUDIO_PLAY_COMBO, Math.min(6, gameState.combo / 10 + 1));
      } else if (gameState.combo >= 3) {
        this._spawnComboText(`×${gameState.combo}`, 'combo-small');
      }
    });

    // Charge meter
    eventBus.on(Events.CHARGE_START, () => {
      this._chargeWrap.classList.add('active');
    });
    eventBus.on(Events.CHARGE_UPDATE, ({ level }) => {
      this._chargeFill.style.height = `${level * 100}%`;
      this._chargeWrap.classList.toggle('full', level >= 0.99);
    });
    eventBus.on(Events.CHARGE_RELEASE, () => {
      this._chargeWrap.classList.remove('active', 'full');
      this._chargeFill.style.height = '0%';
    });

    // Combo decay tick
    this._comboInterval = setInterval(() => {
      if (gameState.combo > 0) {
        gameState.comboTimer -= 0.1;
        if (gameState.comboTimer <= 0) gameState.combo = 0;
      }
    }, 100);
  }

  _popSlapNum() {
    this._slapNum.classList.remove('pop');
    void this._slapNum.offsetWidth;
    this._slapNum.classList.add('pop');
  }

  _spawnComboText(text, className) {
    const el = document.createElement('div');
    el.className = `combo-text ${className}`;
    el.textContent = text;
    // Slight random offset so rapid combos don't stack perfectly
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 60}px`);
    el.style.setProperty('--rot', `${(Math.random() - 0.5) * 14}deg`);
    this._comboLayer.appendChild(el);
    el.addEventListener('animationend', () => el.remove());
  }

  dispose() {
    clearInterval(this._comboInterval);
  }
}
