// ============================================================
// Game.js — Main orchestrator: init systems, run render loop
// ============================================================

import * as THREE from 'three';
import { CAMERA, WORLD } from './Constants.js';
import { eventBus, Events } from './EventBus.js';
import { gameState } from './GameState.js';
import { InputSystem } from '../systems/InputSystem.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { PhysicsSystem } from '../systems/PhysicsSystem.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { FireParticleSystem } from '../systems/FireParticleSystem.js';
import { ChargeSystem } from '../systems/ChargeSystem.js';
import { Butt } from '../gameplay/Butt.js';
import { Fan } from '../gameplay/Fan.js';
import { LevelBuilder } from '../level/LevelBuilder.js';
import { HUD } from '../ui/HUD.js';

export class Game {
  constructor(container) {
    this.container = container;
    this.clock = new THREE.Clock();
    this._cameraShake = 0;
    this._baseCamPos = new THREE.Vector3(CAMERA.POSITION.x, CAMERA.POSITION.y, CAMERA.POSITION.z);
    this.init();
  }

  init() {
    // --- Renderer ---
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    // --- Scene & Camera ---
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(WORLD.BACKGROUND_COLOR);
    this.scene.fog = new THREE.Fog(WORLD.FOG_COLOR, WORLD.FOG_NEAR, WORLD.FOG_FAR);

    this.camera = new THREE.PerspectiveCamera(
      CAMERA.FOV,
      window.innerWidth / window.innerHeight,
      CAMERA.NEAR,
      CAMERA.FAR,
    );
    this.camera.position.copy(this._baseCamPos);
    this.camera.lookAt(CAMERA.LOOK_AT.x, CAMERA.LOOK_AT.y, CAMERA.LOOK_AT.z);

    // --- Systems ---
    this.input = new InputSystem(this.renderer.domElement, this.camera);
    this.audio = new AudioSystem();
    this.physics = new PhysicsSystem();
    this.particles = new ParticleSystem(this.scene);
    this.fire = new FireParticleSystem(this.scene);
    this.charge = new ChargeSystem(this.audio, this.fire);

    // --- World ---
    this.level = new LevelBuilder(this.scene);

    // --- Gameplay objects ---
    this.butt = new Butt(this.scene);
    this.fan = new Fan(this.scene);

    // --- UI ---
    this.hud = new HUD();

    this._bindEvents();

    window.addEventListener('resize', this._onResize.bind(this));

    gameState.isPlaying = true;
    eventBus.emit(Events.GAME_START);

    // Official Three.js pattern — pauses when tab hidden
    this.renderer.setAnimationLoop(this._update.bind(this));
  }

  _bindEvents() {
    eventBus.on(Events.BUTT_HIT, (hit) => {
      const cm = hit.chargeMult || 1;
      // Deform the butt, burst particles, play slap, shake camera.
      // Charged slaps amplify every effect.
      this.butt.applyHit(hit.point, hit.force, hit.normal, cm);
      this.particles.emitBurst(hit.point, hit.force, cm);
      this.audio.playSlap(hit.force, cm);
      this._cameraShake = Math.min(0.5, (0.05 + hit.force * 0.12) * (0.7 + cm * 0.5));
    });

    eventBus.on(Events.AUDIO_PLAY_COMBO, (stage) => {
      this.audio.playCombo(stage);
    });

    eventBus.on(Events.AUDIO_MUTE_TOGGLE, () => {
      gameState.isMuted = !gameState.isMuted;
      this.audio.setMuted(gameState.isMuted);
    });
  }

  _update() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;

    this.input.update(dt);

    // Charge (蓄力): hold left button to power up. Fire + audio driven here.
    this.charge.update(dt, this.input.pointerDown, this.fan.getHitPosition(), this.camera);
    this.fire.update(dt, this.camera);

    this.fan.update(dt, this.input);
    this.physics.update(dt);
    // Pass the charge system; its multiplier is consumed only if a slap lands.
    this.physics.checkFanButt(this.fan, this.butt, this.charge);
    this.butt.update(dt, t);
    this.particles.update(dt);
    this.level.update(dt, t);

    // Camera shake (decays quickly)
    if (this._cameraShake > 0.002) {
      this.camera.position.x = this._baseCamPos.x + (Math.random() - 0.5) * this._cameraShake;
      this.camera.position.y = this._baseCamPos.y + (Math.random() - 0.5) * this._cameraShake;
      this._cameraShake *= 0.82;
    } else {
      this.camera.position.copy(this._baseCamPos);
    }

    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
