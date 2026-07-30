// ============================================================
// Butt.js — Procedural 3D butt with vertex-level soft-body
// jiggle physics (spring-damper per vertex + wave propagation)
// ============================================================

import * as THREE from 'three';
import { BUTT_CONFIG, COLORS, COMBO_CONFIG } from '../core/Constants.js';
import { eventBus, Events } from '../core/EventBus.js';
import { gameState } from '../core/GameState.js';

export class Butt {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(BUTT_CONFIG.POSITION.x, BUTT_CONFIG.POSITION.y, BUTT_CONFIG.POSITION.z);

    this._buildGeometry();
    this._buildPhysics();
    this._buildMaterial();

    this._hitPoint = new THREE.Vector3();
    this._blushIntensity = 0;

    scene.add(this.group);
    this._bindEvents();
  }

  // ------------------------------------------------------------
  // Geometry: two squashed spheres (cheeks) merged into one mesh
  // so the jiggle sim runs on a single vertex buffer.
  // ------------------------------------------------------------
  _buildGeometry() {
    const r = BUTT_CONFIG.CHEEK_RADIUS;
    const seg = BUTT_CONFIG.CHEEK_SEGMENTS;
    const offX = BUTT_CONFIG.CHEEK_OFFSET_X;

    const left = new THREE.SphereGeometry(r, seg, seg);
    const right = new THREE.SphereGeometry(r, seg, seg);

    // Squash into cheek shape: wider (x), taller (y), shallower (z)
    left.scale(1.0, 1.15, 0.82);
    right.scale(1.0, 1.15, 0.82);
    left.translate(-offX, 0, 0);
    right.translate(offX, 0, 0);

    this.geometry = this._mergeGeometries(left, right);
    left.dispose();
    right.dispose();

    // Carve the crack: pull vertices near x=0 inward on the back side
    const pos = this.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const crack = Math.exp(-(x * x) / (2 * 0.09 * 0.09)); // gaussian around x=0
      const back = THREE.MathUtils.smoothstep(z, -r * 0.2, r * 0.7); // only back half
      pos.setZ(i, z - crack * BUTT_CONFIG.CRACK_DEPTH * back);
    }
    pos.needsUpdate = true;
    this.geometry.computeVertexNormals();

    // Keep pristine copy for physics rest positions
    this._basePositions = new Float32Array(pos.array);
  }

  _mergeGeometries(a, b) {
    const posA = a.attributes.position.array;
    const posB = b.attributes.position.array;
    const norA = a.attributes.normal.array;
    const norB = b.attributes.normal.array;
    const uvA = a.attributes.uv.array;
    const uvB = b.attributes.uv.array;
    const idxA = a.index.array;
    const idxB = b.index.array;

    const vertCount = posA.length / 3 + posB.length / 3;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    positions.set(posA, 0);
    positions.set(posB, posA.length);
    normals.set(norA, 0);
    normals.set(norB, norA.length);
    uvs.set(uvA, 0);
    uvs.set(uvB, uvA.length);

    const offset = posA.length / 3;
    const indices = new Uint32Array(idxA.length + idxB.length);
    indices.set(idxA, 0);
    for (let i = 0; i < idxB.length; i++) indices[idxA.length + i] = idxB[i] + offset;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    return geo;
  }

  // ------------------------------------------------------------
  // Soft-body physics: per-vertex spring-damper.
  // Each vertex has a displacement offset + velocity; a hit injects
  // an impulse that falls off with distance from the impact point,
  // then the wave propagates via neighbor coupling.
  // ------------------------------------------------------------
  _buildPhysics() {
    const count = this.geometry.attributes.position.count;
    this._disp = new Float32Array(count * 3);   // displacement offset
    this._vel = new Float32Array(count * 3);    // displacement velocity

    // Neighbor adjacency for wave propagation (spatial hash on rest pos)
    this._neighbors = this._buildNeighbors(count);
  }

  _buildNeighbors(count) {
    const pos = this._basePositions;
    const cellSize = 0.28;
    const grid = new Map();

    const key = (x, y, z) =>
      `${Math.floor(x / cellSize)},${Math.floor(y / cellSize)},${Math.floor(z / cellSize)}`;

    for (let i = 0; i < count; i++) {
      const k = key(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }

    const neighbors = new Array(count);
    for (let i = 0; i < count; i++) {
      const cx = Math.floor(pos[i * 3] / cellSize);
      const cy = Math.floor(pos[i * 3 + 1] / cellSize);
      const cz = Math.floor(pos[i * 3 + 2] / cellSize);
      const found = [];
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const cell = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
            if (!cell) continue;
            for (const j of cell) {
              if (j !== i) found.push(j);
            }
          }
      neighbors[i] = found;
    }
    return neighbors;
  }

  _buildMaterial() {
    this.material = new THREE.MeshStandardMaterial({
      color: COLORS.SKIN,
      roughness: BUTT_CONFIG.SKIN_ROUGHNESS,
      metalness: BUTT_CONFIG.SKIN_METALNESS,
    });
    // Inject per-vertex blush: reddens the diffuse AND adds emissive glow so
    // slapped areas read as hot/red regardless of lighting. A uniform uFlash
    // drives a whole-butt red flash on impact.
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.uFlash = { value: 0 };
      this._shader = shader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
         varying float vBlush;
         attribute float aBlush;`,
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vBlush = aBlush;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
         varying float vBlush;
         uniform float uFlash;`,
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float blushAmt = clamp(vBlush + uFlash, 0.0, 1.0);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.28, 0.24), blushAmt * 0.7);`,
      );
      // Add emissive red so the slap glow is visible even in shadow
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float blushGlow = clamp(vBlush * 1.1 + uFlash * 0.8, 0.0, 1.0);
         totalEmissiveRadiance += vec3(0.9, 0.12, 0.1) * blushGlow;`,
      );
    };

    // Per-vertex blush attribute
    const count = this.geometry.attributes.position.count;
    this._blush = new Float32Array(count);
    this.geometry.setAttribute('aBlush', new THREE.BufferAttribute(this._blush, 1));

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = false;
    this.group.add(this.mesh);

    // Subtle pedestal so the butt reads as a "toy on a stand"
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.18, 32),
      new THREE.MeshStandardMaterial({ color: 0xff9eb5, roughness: 0.8 }),
    );
    pedestal.position.y = -BUTT_CONFIG.CHEEK_RADIUS * 1.15 - 0.09;
    this.group.add(pedestal);
  }

  _bindEvents() {
    // (hits arrive via applyHit from Game.js)
  }

  // ------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------

  /**
   * Inject a slap impulse at a world-space point.
   * force ∈ [0..1]. chargeMult >= 1 amplifies everything.
   */
  applyHit(worldPoint, force = 0.5, normal = null, chargeMult = 1) {
    const local = this.group.worldToLocal(worldPoint.clone());
    const pos = this._basePositions;
    const count = pos.length / 3;
    const cm = Math.min(3.2, Math.max(1, chargeMult));
    const impulse = BUTT_CONFIG.HIT_IMPULSE * (0.5 + force * 0.8) * cm
      * (1 + (Math.random() - 0.5) * BUTT_CONFIG.HIT_IMPULSE_VARIANCE);

    // Bigger charge = wider impact area
    const radius = BUTT_CONFIG.IMPACT_RADIUS * (0.8 + cm * 0.25);
    const sigma2 = 2 * radius * radius;

    for (let i = 0; i < count; i++) {
      const dx = pos[i * 3] - local.x;
      const dy = pos[i * 3 + 1] - local.y;
      const dz = pos[i * 3 + 2] - local.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const w = Math.exp(-d2 / sigma2);
      if (w < 0.01) continue;

      // Push outward along vertex normal (from rest geometry)
      const nx = this.geometry.attributes.normal.getX(i);
      const ny = this.geometry.attributes.normal.getY(i);
      const nz = this.geometry.attributes.normal.getZ(i);

      // Velocity impulse — mainly along normal, plus a bit of inward "squish"
      this._vel[i * 3] += nx * impulse * w;
      this._vel[i * 3 + 1] += ny * impulse * w + impulse * w * 0.15;
      this._vel[i * 3 + 2] += nz * impulse * w;

      // Blush builds up where slapped (stronger with charge), fades over time
      this._blush[i] = Math.min(1, this._blush[i]
        + w * BUTT_CONFIG.BLUSH_STRENGTH * (0.4 + force * 0.6) * (0.6 + cm * 0.4));
    }
    this.geometry.attributes.aBlush.needsUpdate = true;

    // Whole-butt red flash on impact (decays in update)
    this._flash = Math.min(1, (this._flash || 0) + (0.4 + force * 0.6) * (0.6 + cm * 0.4));

    // Whole-group squash & reactivity — charged slaps squash harder
    this._squash = Math.min(0.55, (this._squash || 0) + (0.08 + force * 0.14) * (0.7 + cm * 0.5));

    eventBus.emit(Events.BUTT_JIGGLE, { force });
  }

  update(dt, time) {
    if (dt <= 0) return;
    const pos = this.geometry.attributes.position;
    const base = this._basePositions;
    const disp = this._disp;
    const vel = this._vel;
    const count = pos.count;

    const k = BUTT_CONFIG.JIGGLE_STIFFNESS;
    const damp = BUTT_CONFIG.JIGGLE_DAMPING;
    const maxD = BUTT_CONFIG.JIGGLE_MAX_DISPLACEMENT;
    const waveK = BUTT_CONFIG.WAVE_SPEED * BUTT_CONFIG.WAVE_SPEED;

    // Semi-implicit Euler integration of the spring lattice
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // Laplacian (neighbor coupling) for wave propagation
      let lapX = 0, lapY = 0, lapZ = 0;
      const nbrs = this._neighbors[i];
      const n = nbrs.length;
      if (n > 0) {
        for (let m = 0; m < n; m++) {
          const j3 = nbrs[m] * 3;
          lapX += disp[j3] - disp[i3];
          lapY += disp[j3 + 1] - disp[i3 + 1];
          lapZ += disp[j3 + 2] - disp[i3 + 2];
        }
        lapX /= n; lapY /= n; lapZ /= n;
      }

      // Spring back to rest + damping + wave coupling
      const ax = (-k * disp[i3] - damp * vel[i3] + waveK * lapX) / BUTT_CONFIG.JIGGLE_MASS;
      const ay = (-k * disp[i3 + 1] - damp * vel[i3 + 1] + waveK * lapY) / BUTT_CONFIG.JIGGLE_MASS;
      const az = (-k * disp[i3 + 2] - damp * vel[i3 + 2] + waveK * lapZ) / BUTT_CONFIG.JIGGLE_MASS;

      vel[i3] += ax * dt;
      vel[i3 + 1] += ay * dt;
      vel[i3 + 2] += az * dt;

      disp[i3] += vel[i3] * dt;
      disp[i3 + 1] += vel[i3 + 1] * dt;
      disp[i3 + 2] += vel[i3 + 2] * dt;

      // Clamp displacement
      const dLen = Math.sqrt(disp[i3] ** 2 + disp[i3 + 1] ** 2 + disp[i3 + 2] ** 2);
      if (dLen > maxD) {
        const s = maxD / dLen;
        disp[i3] *= s; disp[i3 + 1] *= s; disp[i3 + 2] *= s;
      }

      // Write final position = rest + displacement
      pos.array[i3] = base[i3] + disp[i3];
      pos.array[i3 + 1] = base[i3 + 1] + disp[i3 + 1];
      pos.array[i3 + 2] = base[i3 + 2] + disp[i3 + 2];
    }

    pos.needsUpdate = true;
    this.geometry.computeVertexNormals();

    // Squash & stretch on the whole group (juicy secondary motion)
    if (this._squash > 0.001) {
      this._squash *= Math.exp(-9 * dt);
      const s = this._squash;
      this.group.scale.set(1 + s * 0.6, 1 - s, 1 + s * 0.6);
    } else {
      this.group.scale.setScalar(1);
    }

    // Idle breathing so it always feels alive
    this.group.rotation.z = Math.sin(time * 0.8) * 0.015;
    this.group.position.y = BUTT_CONFIG.POSITION.y + Math.sin(time * 1.3) * 0.012;

    // Blush fades slowly
    let blushDirty = false;
    for (let i = 0; i < count; i++) {
      if (this._blush[i] > 0.001) {
        this._blush[i] = Math.max(0, this._blush[i] - dt * BUTT_CONFIG.BLUSH_FADE);
        blushDirty = true;
      }
    }
    if (blushDirty) this.geometry.attributes.aBlush.needsUpdate = true;

    // Whole-butt red flash decays quickly after impact
    if (this._flash > 0.001) {
      this._flash *= Math.exp(-5 * dt);
      if (this._flash < 0.001) this._flash = 0;
    }
    if (this._shader) this._shader.uniforms.uFlash.value = this._flash || 0;
  }

  dispose() {
    this.scene.remove(this.group);
    this.geometry.dispose();
    this.material.dispose();
    this.group.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry.dispose();
        if (obj.material.dispose) obj.material.dispose();
      }
    });
  }
}
