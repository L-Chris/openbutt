// ============================================================
// EventBus.js — Singleton pub/sub for all module communication
// ============================================================

export const Events = {
  // Game lifecycle
  GAME_START: 'game:start',
  GAME_RESET: 'game:reset',

  // Fan
  FAN_MOVE: 'fan:move',
  FAN_SLAP: 'fan:slap',

  // Charge (蓄力)
  CHARGE_START: 'charge:start',
  CHARGE_UPDATE: 'charge:update',   // payload: { level } 0..1
  CHARGE_RELEASE: 'charge:release', // payload: { level }
  CHARGE_CANCEL: 'charge:cancel',

  // Butt
  BUTT_HIT: 'butt:hit',
  BUTT_JIGGLE: 'butt:jiggle',

  // Combo / Score
  COMBO_UPDATE: 'combo:update',
  COMBO_MILESTONE: 'combo:milestone',
  SCORE_UPDATE: 'score:update',

  // Audio
  AUDIO_PLAY_SLAP: 'audio:play-slap',
  AUDIO_PLAY_JIGGLE: 'audio:play-jiggle',
  AUDIO_PLAY_COMBO: 'audio:play-combo',
  AUDIO_MUTE_TOGGLE: 'audio:mute-toggle',

  // Particles
  PARTICLES_EMIT: 'particles:emit',

  // UI
  UI_SHOW_COMBO: 'ui:show-combo',
  UI_HIDE_COMBO: 'ui:hide-combo',
};

class EventBus {
  constructor() {
    if (EventBus._instance) return EventBus._instance;
    EventBus._instance = this;
    this._listeners = {};
  }

  on(event, callback) {
    if (!this._listeners[event]) this._listeners[event] = [];
    this._listeners[event].push(callback);
    return () => this.off(event, callback);
  }

  once(event, callback) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      callback(...args);
    };
    return this.on(event, wrapper);
  }

  off(event, callback) {
    if (!this._listeners[event]) return;
    this._listeners[event] = this._listeners[event].filter(cb => cb !== callback);
  }

  emit(event, ...args) {
    if (!this._listeners[event]) return;
    for (const cb of [...this._listeners[event]]) {
      cb(...args);
    }
  }

  clear() {
    this._listeners = {};
  }
}

export const eventBus = new EventBus();
