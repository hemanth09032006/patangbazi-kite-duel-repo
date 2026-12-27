// Core game controller: 8 Challenging Telugu Sankranti Levels, Animated Rooftop Flyers, Angry Neighbor Reactions & Wind/Bird Physics

import { KITES, LEVELS, PROGRESS_KEY } from './config.js';
import { clamp, dist, pointToSegmentDist, segmentIntersection, yToAltitudeMeters } from './physics.js';
import { PlayerKite, RivalKite, RooftopFlyer, BirdFlock, SeveredKite, Shockwave, Particle, FloatingText } from './entities.js';
import { SoundEngine } from './audio.js';
import { GameRenderer } from './renderer.js';

export class PatangGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.renderer = new GameRenderer(canvas);
    this.sound = new SoundEngine();

    this.progress = this._loadProgress();
    this.selectedLevel = 1;
    this.selectedKite = KITES[0];
    this.mode = 'menu';
    this.rafId = null;
    this.lastTime = 0;

    this.score = 0;
    this.lives = 3;
    this.levelCuts = 0;
    this.peakHeight = 0;
    this.currentHeight = 60;
    this.skyProgress = 0;
    this.shake = 0;
    this.hitStop = 0;

    this.wind = { x: 48, y: -5, targetX: 48, targetY: -5, timer: 5 };
    this.playerFlyer = new RooftopFlyer('player', 0.5, '#f97316', '#f8fafc', true);
    this.neighborFlyers = [
      new RooftopFlyer('left1', 0.14, '#0ea5e9', '#1e293b', false),
      new RooftopFlyer('left2', 0.25, '#10b981', '#1e293b', false),
      new RooftopFlyer('right1', 0.76, '#ec4899', '#1e293b', false),
      new RooftopFlyer('right2', 0.88, '#8b5cf6', '#1e293b', false)
    ];

    this.player = null;
    this.rivals = [];
    this.rivalQueue = [];
    this.birds = [];
    this.severedKites = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.birdTimer = 6;

    this.input = {
      keyX: 0,
      keyY: 0,
      keys: new Set(),
      pointerActive: false,
      pointerX: 0,
      pointerY: 0,
      kheench: false,
      dheel: false
    };

    this._initMenuScene();
  }

  _loadProgress() {
    try {
      const raw = window.localStorage.getItem(PROGRESS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: clamp(Number(parsed.unlockedLevel) || 1, 1, LEVELS.length),
          bestScore: Number(parsed.bestScore) || 0
        };
      }
    } catch {
      // ignore storage errors
    }
    return { unlockedLevel: 1, bestScore: 0 };
  }

  _saveProgress() {
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(this.progress));
    } catch {
      // ignore storage errors
    }
  }

  _initMenuScene() {
    const w = this.renderer.width;
    const h = this.renderer.height;
    const roofY = h - 78;
    this.playerFlyer.update(0.016, w, roofY, null);
    this.neighborFlyers.forEach((nf) => nf.update(0.016, w, roofY, null));
    this.player = new PlayerKite(w * 0.5, h * 0.46, this.selectedKite, this.playerFlyer.handX, this.playerFlyer.handY);
    this.rivals = [
      new RivalKite('scout', w * 0.22, h * 0.34, this.neighborFlyers[0], 1),
      new RivalKite('drifter', w * 0.78, h * 0.28, this.neighborFlyers[2], 1)
    ];
  }

  selectLevel(levelNum) {
    if (levelNum > this.progress.unlockedLevel) return false;
    this.selectedLevel = levelNum;
    this.skyProgress = LEVELS[levelNum - 1].skyIndex;
    return true;
  }

  selectKite(kiteId) {
    const found = KITES.find((k) => k.id === kiteId);
    if (!found || found.unlockLevel > this.progress.unlockedLevel) return false;
    this.selectedKite = found;
    if (this.player) this.player.spec = found;
    return true;
  }

  resize(width, height) {
    this.renderer.resize(width, height);
    const roofY = height - 78;
    this.playerFlyer.update(0.016, width, roofY, this.player);
    this.neighborFlyers.forEach((nf) => {
      const r = this.rivals.find((rv) => rv.flyer === nf) || null;
      nf.update(0.016, width, roofY, r);
    });
    if (this.player) {
      this.player.anchorX = this.playerFlyer.handX;
      this.player.anchorY = this.playerFlyer.handY;
      this.player.x = clamp(this.player.x, 30, width - 30);
      this.player.y = clamp(this.player.y, 58, roofY - 58);
    }
    this.renderer.render(this._getRenderState(), performance.now() * 0.001);
  }

  startLevel(levelNum = this.selectedLevel) {
    this.sound.unlock();
    this.selectedLevel = clamp(levelNum, 1, this.progress.unlockedLevel);
    const cfg = LEVELS[this.selectedLevel - 1];

    this.mode = 'playing';
    this.lives = 3;
    this.levelCuts = 0;
    this.peakHeight = 0;
    this.skyProgress = cfg.skyIndex;
    this.shake = 0;
    this.hitStop = 0;
    this.birds = [];
    this.severedKites = [];
    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.birdTimer = Math.max(3.8, cfg.birdInterval * 0.6);
    this.input.kheench = false;
    this.input.dheel = false;

    const dir = Math.random() < 0.5 ? 1 : -1;
    this.wind.x = dir * cfg.windMin;
    this.wind.targetX = dir * ((cfg.windMin + cfg.windMax) * 0.55);
    this.wind.y = -6;
    this.wind.targetY = -6;
    this.wind.timer = 5.5;

    const w = this.renderer.width;
    const h = this.renderer.height;
    const roofY = h - 78;
    this.playerFlyer.mood = 'normal';
    this.playerFlyer.speech = '';
    this.playerFlyer.update(0.016, w, roofY, null);
    this.neighborFlyers.forEach((nf) => {
      nf.mood = 'normal';
      nf.speech = '';
      nf.update(0.016, w, roofY, null);
    });

    this.player = new PlayerKite(w * 0.5, h * 0.56, this.selectedKite, this.playerFlyer.handX, this.playerFlyer.handY);

    // Keep up to 4 active rival kites in the sky at once (one per neighbor flyer), spawning more from queue as they get cut!
    this.rivals = [];
    this.rivalQueue = [...cfg.rivals];
    this._fillActiveRivals(cfg.level);

    this.floatingTexts.push(new FloatingText(w * 0.5, h * 0.34, `LEVEL ${cfg.level}: ${cfg.name.toUpperCase()}`, '#fef08a', 1.24));
    this._syncHud();
  }

  _fillActiveRivals(levelNum) {
    const w = this.renderer.width;
    const h = this.renderer.height;
    for (const nf of this.neighborFlyers) {
      if (this.rivalQueue.length === 0) break;
      const busy = this.rivals.some((r) => r.flyer === nf);
      if (!busy && nf.mood !== 'angry') {
        const typeKey = this.rivalQueue.shift();
        const rx = clamp(nf.x + (Math.random() - 0.5) * 90, 55, w - 55);
        const ry = 95 + Math.random() * (h * 0.24);
        this.rivals.push(new RivalKite(typeKey, rx, ry, nf, levelNum));
      }
    }
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.input.kheench = false;
      this.input.dheel = false;
      this.sound.updateAmbient(0, 0, false, false);
      this.ui.showPause(true);
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.lastTime = performance.now();
      this.ui.showPause(false);
    }
  }

  startLoop() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.lastTime = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if (this.hitStop > 0) this.hitStop -= dt;
      else this._update(dt);
      this.renderer.render(this._getRenderState(), now * 0.001);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _getRenderState() {
    const cfg = LEVELS[this.selectedLevel - 1];
    return {
      skyProgress: this.skyProgress,
      bhogiFire: Boolean(cfg.bhogiFire),
      wind: this.wind,
      player: this.player,
      playerFlyer: this.playerFlyer,
      neighborFlyers: this.neighborFlyers,
      rivals: this.rivals,
      birds: this.birds,
      severedKites: this.severedKites,
      shockwaves: this.shockwaves,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      shake: this.shake,
      targetHeight: this.mode === 'playing' ? cfg.targetHeight : null
    };
  }

  _update(dt) {
    const w = this.renderer.width;
    const h = this.renderer.height;
    const roofY = h - 78;
    const cfg = LEVELS[this.selectedLevel - 1];

    // Natural shifting wind gusts
    this.wind.timer -= dt;
    if (this.wind.timer <= 0) {
      this.wind.timer = 5 + Math.random() * 4;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const mag = cfg.windMin + Math.random() * (cfg.windMax - cfg.windMin);
      this.wind.targetX = dir * mag;
      this.wind.targetY = (Math.random() - 0.5) * 20;
      if (this.mode === 'playing') {
        this.ui.showAlert(dir > 0 ? 'GUSTY EAST WIND →' : '← GUSTY WEST WIND', 'wind');
      }
    }
    this.wind.x += (this.wind.targetX - this.wind.x) * 0.72 * dt;
    this.wind.y += (this.wind.targetY - this.wind.y) * 0.72 * dt;

    if (this.shake > 0) this.shake = Math.max(0, this.shake - 30 * dt);

    // Update animated rooftop flyers
    this.playerFlyer.update(dt, w, roofY, this.player, this.input.kheench, this.input.dheel);
    if (this.player) {
      this.player.anchorX = this.playerFlyer.handX;
      this.player.anchorY = this.playerFlyer.handY;
    }
    for (const nf of this.neighborFlyers) {
      const r = this.rivals.find((rv) => rv.flyer === nf) || null;
      nf.update(dt, w, roofY, r, Boolean(r && r.counterPullTimer > 0), false);
    }

    if (this.mode === 'menu') {
      if (this.player) {
        this.player.x = w * 0.5 + Math.sin(performance.now() * 0.0012) * 70;
        this.player.y = h * 0.46 + Math.cos(performance.now() * 0.0016) * 26;
      }
      for (const r of this.rivals) r.update(dt, this.player, this.wind, w, roofY);
      return;
    }

    if (this.mode !== 'playing') return;

    // Launch next queued rival once an angry neighbor calms down
    this._fillActiveRivals(cfg.level);

    this.sound.updateAmbient(
      Math.hypot(this.wind.x, this.wind.y),
      this.player.tension,
      true,
      this.input.kheench
    );

    this.player.update(dt, this.input, this.wind, w, h, roofY);

    this.currentHeight = yToAltitudeMeters(this.player.y, roofY);
    if (this.currentHeight > this.peakHeight) this.peakHeight = this.currentHeight;

    if (this.player.threadHealth <= 0) {
      this._handleThreadSnap('THREAD SNAPPED!');
      return;
    }

    // Spawn telegraphed bird flocks (up to maxBirds simultaneously on harder levels!)
    this.birdTimer -= dt;
    if (this.birdTimer <= 0 && this.birds.length < cfg.maxBirds) {
      this.birdTimer = cfg.birdInterval + Math.random() * 2.5;
      const flockY = 90 + Math.random() * Math.max(60, roofY - 260);
      const fromLeft = Math.random() < 0.5;
      this.birds.push(new BirdFlock(fromLeft, flockY, w, cfg.level));
      this.sound.playBirdWarning();
      this.ui.showAlert('BIRDS COMING — DUCK DOWN TO PROTECT THREAD!', 'danger');
    }

    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.update(dt);

      if (b.warningTimer <= 0 && !b.damagedPlayer && this.player.invulnTimer <= 0) {
        const kiteDist = dist(b.x, b.y, this.player.x, this.player.y);
        const threadDist = pointToSegmentDist(
          b.x, b.y, this.player.anchorX, this.player.anchorY, this.player.x, this.player.y
        );
        const playerAboveOrAtBird = this.player.y <= b.y + b.bandRadius;
        if (playerAboveOrAtBird && (kiteDist < 36 || threadDist < 24)) {
          b.damagedPlayer = true;
          const dmg = Math.round(34 / this.player.spec.threadArmor);
          this.player.threadHealth = clamp(this.player.threadHealth - dmg, 0, 100);
          this.shake = 10;
          this.sound.playBirdHit();
          this._burstParticles(b.x, b.y, '#e2e8f0', 14, 'confetti', 80);
          this.floatingTexts.push(new FloatingText(b.x, b.y - 16, `BIRDS HIT THREAD -${dmg}%!`, '#fca5a5', 1.08));
          if (this.player.threadHealth <= 0) {
            this._handleThreadSnap('THREAD CUT BY BIRDS!');
            return;
          }
        }
      }

      if (!b.dodgedAwarded && !b.damagedPlayer && b.warningTimer <= 0) {
        const passed = b.dir > 0 ? b.x > this.player.x + 55 : b.x < this.player.x - 55;
        if (passed && this.player.y > b.y + b.bandRadius) {
          b.dodgedAwarded = true;
          this.score += 50;
          this.floatingTexts.push(new FloatingText(this.player.x, this.player.y - 20, 'CLEAN DUCK +50', '#86efac', 0.95));
        }
      }

      if (b.x < -90 || b.x > w + 90) this.birds.splice(i, 1);
    }

    // Update rivals & resolve challenging Pech string duels
    for (let i = this.rivals.length - 1; i >= 0; i--) {
      const r = this.rivals[i];
      r.update(dt, this.player, this.wind, w, roofY);
      const hit = segmentIntersection(
        this.player.anchorX, this.player.anchorY, this.player.x, this.player.y,
        r.anchorX, r.anchorY, r.x, r.y
      );
      if (hit) this._resolvePech(r, i, hit, dt);
    }

    // Patang Loot
    for (let i = this.severedKites.length - 1; i >= 0; i--) {
      const sk = this.severedKites[i];
      sk.update(dt, this.wind);
      if (sk.lootable && dist(sk.x, sk.y, this.player.x, this.player.y) < sk.size + 26) {
        sk.lootable = false;
        this.score += 120;
        this.player.threadHealth = clamp(this.player.threadHealth + 16, 0, 100);
        this.sound.playLoot();
        this.shockwaves.push(new Shockwave(sk.x, sk.y, '#fef08a', 55));
        this._burstParticles(sk.x, sk.y, '#fde047', 16, 'confetti');
        this.floatingTexts.push(new FloatingText(sk.x, sk.y - 14, 'PATANG LOOT +120!', '#fef08a', 1.05));
        this.severedKites.splice(i, 1);
        continue;
      }
      if (sk.life <= 0 || sk.y > roofY + 20) this.severedKites.splice(i, 1);
    }

    // Update FX
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].update(dt);
      if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      this.floatingTexts[i].update(dt);
      if (this.floatingTexts[i].life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Level complete!
    if (this.levelCuts >= cfg.targetCuts && this.peakHeight >= cfg.targetHeight) {
      this._completeLevel(cfg);
      return;
    }

    this._syncHud();
  }

  _resolvePech(rival, rivalIdx, hit, dt) {
    this.sound.playSpark();
    rival.clashPoint = hit;
    this._burstParticles(hit.x, hit.y, '#fde047', 3, 'circle', 60);
    if (rival.hitCooldown > 0) return;

    const pPower = this.player.getCuttingPower();
    const rPower = rival.getCuttingPower();

    if (pPower >= rPower + 6) {
      const rate = (2.8 + (pPower - rPower) * 0.075) / rival.spec.clashResist;
      rival.clashProgress = Math.min(1, rival.clashProgress + rate * dt);
      if (rival.clashProgress >= 1) {
        rival.clashProgress = 0;
        rival.hp -= 1;
        rival.hitCooldown = 0.5;
        this.hitStop = 0.05;
        this.shake = 10;
        this.shockwaves.push(new Shockwave(hit.x, hit.y, '#fde047', 85));

        if (rival.hp <= 0) {
          this.rivals.splice(rivalIdx, 1);
          this.severedKites.push(new SeveredKite(rival));
          this.levelCuts += 1;
          this.score += rival.spec.points;

          // Neighbor glares angrily at us on the rooftop + Player cheers!
          rival.flyer.triggerAngry(this.playerFlyer.x, 3.6);
          this.playerFlyer.triggerHappy(1.6);

          this.sound.playCut();
          this.sound.playAngryGrumble();
          this._burstParticles(hit.x, hit.y, rival.spec.primary, 24, 'confetti');
          this.floatingTexts.push(new FloatingText(hit.x, hit.y - 14, 'KAI PO CHE!', '#fef08a', 1.24));
        } else {
          this.sound.playCut();
          this.floatingTexts.push(new FloatingText(hit.x, hit.y - 14, 'THREAD FRAYED!', '#fb923c', 1.05));
        }
      }
    } else if (!this.input.dheel && this.player.invulnTimer <= 0) {
      // Tougher rival counter-cut damage!
      const dmgRate = 48 / this.player.spec.threadArmor;
      this.player.threadHealth = clamp(this.player.threadHealth - dmgRate * dt, 0, 100);
      this._burstParticles(hit.x, hit.y, '#ef4444', 4, 'circle', 80);
      this.shake = 4;
      if (this.player.threadHealth <= 0) {
        this._handleThreadSnap('OUT-CUT BY NEIGHBOR!');
      }
    }
  }

  _handleThreadSnap(reason) {
    this.sound.playSnapLoss();
    this.shake = 14;
    this.lives -= 1;
    this._burstParticles(this.player.x, this.player.y, '#ef4444', 24, 'confetti');
    this.floatingTexts.push(new FloatingText(this.player.x, this.player.y - 16, reason, '#fca5a5', 1.2));

    if (this.lives <= 0) {
      this.mode = 'gameover';
      this.input.kheench = false;
      this.input.dheel = false;
      this.sound.updateAmbient(0, 0, false, false);
      if (this.score > this.progress.bestScore) {
        this.progress.bestScore = this.score;
        this._saveProgress();
      }
      this._syncHud();
      this.ui.showGameOver({
        score: this.score,
        bestScore: this.progress.bestScore,
        cuts: this.levelCuts,
        peakHeight: this.peakHeight,
        level: this.selectedLevel
      });
    } else {
      const w = this.renderer.width;
      const h = this.renderer.height;
      this.player = new PlayerKite(w * 0.5, h * 0.56, this.selectedKite, this.playerFlyer.handX, this.playerFlyer.handY);
      this.player.invulnTimer = 2.4;
      this._syncHud();
    }
  }

  _completeLevel(cfg) {
    this.mode = 'levelclear';
    this.input.kheench = false;
    this.input.dheel = false;
    this.sound.updateAmbient(0, 0, false, false);
    this.sound.playLevelWin();

    let newlyUnlockedKite = null;
    if (cfg.level >= this.progress.unlockedLevel && cfg.level < LEVELS.length) {
      this.progress.unlockedLevel = cfg.level + 1;
      if (cfg.unlocksKite) {
        newlyUnlockedKite = KITES.find((k) => k.id === cfg.unlocksKite) || null;
      }
    }
    this.score += 300 * cfg.level;
    if (this.score > this.progress.bestScore) this.progress.bestScore = this.score;
    this._saveProgress();
    this._syncHud();

    this.ui.showLevelComplete({
      level: cfg.level,
      levelName: cfg.name,
      hasNext: cfg.level < LEVELS.length,
      score: this.score,
      peakHeight: this.peakHeight,
      threadLeft: Math.round(this.player.threadHealth),
      cuts: this.levelCuts,
      unlockedKite: newlyUnlockedKite
    });
  }

  _burstParticles(x, y, color, count, shape, gravity = 120) {
    const palette = shape === 'confetti'
      ? [color, '#fde047', '#f97316', '#38bdf8', '#f43f5e']
      : [color, '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 48 + Math.random() * 195;
      const c = palette[i % palette.length];
      this.particles.push(
        new Particle(x, y, Math.cos(a) * spd, Math.sin(a) * spd - 35, c, 2.5 + Math.random() * 3.5, 0.45 + Math.random() * 0.55, shape, gravity)
      );
    }
  }

  _syncHud() {
    const cfg = LEVELS[this.selectedLevel - 1];
    this.ui.updateHud({
      level: cfg.level,
      levelName: cfg.name,
      cuts: this.levelCuts,
      targetCuts: cfg.targetCuts,
      height: this.currentHeight,
      peakHeight: this.peakHeight,
      targetHeight: cfg.targetHeight,
      score: this.score,
      lives: this.lives,
      windX: this.wind.x,
      windY: this.wind.y,
      threadHealth: this.player ? this.player.threadHealth : 100,
      tension: this.player ? this.player.tension : 0,
      stance: this.input.kheench ? 'kheench' : this.input.dheel ? 'dheel' : 'neutral'
    });
  }
}
