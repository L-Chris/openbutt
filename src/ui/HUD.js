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
      <div class="hud-top">
        <div class="hud-brand">
          <span class="hud-title">拍拍乐</span>
          <span class="hud-sub">BUTT SLAP · 解压神器</span>
        </div>
        <div class="hud-right">
          <div class="slap-counter">
            <span class="slap-num" id="slap-num">0</span>
            <span class="slap-label">拍打次数</span>
          </div>
          <button class="mute-btn" id="mute-btn" aria-label="切换音效">🔊</button>
        </div>
      </div>

      <div class="combo-layer" id="combo-layer"></div>

      <div class="hud-bottom">
        <div class="relief-meter">
          <div class="relief-head">
            <span class="relief-title">解压进度</span>
            <span class="relief-stage" id="relief-stage">Lv.1</span>
          </div>
          <div class="relief-track">
            <div class="relief-fill" id="relief-fill"></div>
            <div class="relief-shine"></div>
          </div>
        </div>
        <p class="hud-hint">移动鼠标挥动扇子 · 快速拍打屁股解压</p>
      </div>
    `;

    this._slapNum = document.getElementById('slap-num');
    this._reliefFill = document.getElementById('relief-fill');
    this._reliefStage = document.getElementById('relief-stage');
    this._comboLayer = document.getElementById('combo-layer');
    this._muteBtn = document.getElementById('mute-btn');

    this._muteBtn.addEventListener('click', () => {
      eventBus.emit(Events.AUDIO_MUTE_TOGGLE);
    });
  }

  _bindEvents() {
    eventBus.on(Events.BUTT_HIT, ({ force }) => {
      gameState.totalSlaps++;
      gameState.stressLevel++;

      // Combo bookkeeping
      gameState.combo++;
      gameState.comboTimer = COMBO_CONFIG.WINDOW;
      gameState.maxCombo = Math.max(gameState.maxCombo, gameState.combo);

      this._slapNum.textContent = gameState.totalSlaps;
      this._popSlapNum();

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
        this._spawnComboText(`解压等级 Lv.${stage}!`, 'combo-milestone');
      }

      // Combo popup on milestones
      if (COMBO_CONFIG.MILESTONES.includes(gameState.combo)) {
        this._spawnComboText(`${gameState.combo} 连击!`, 'combo-big');
        eventBus.emit(Events.AUDIO_PLAY_COMBO, Math.min(6, gameState.combo / 10 + 1));
      } else if (gameState.combo >= 3) {
        this._spawnComboText(`×${gameState.combo}`, 'combo-small');
      }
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
