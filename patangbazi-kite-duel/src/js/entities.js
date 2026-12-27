// Entities: PlayerKite, RivalKite (with counter-pull AI), RooftopFlyer (animated hands & angry glares), BirdFlock

import { clamp, dist } from './physics.js';
import { ANGRY_QUIPS, RIVAL_TYPES } from './config.js';

/**
 * Animated Rooftop Person holding the manja & firki spool.
 * Player flyer moves hands dynamically with kite & Kheench/Dheel.
 * Neighbor flyers glare angrily at the player when their kite is cut!
 */
export class RooftopFlyer {
  constructor(id, xFrac, shirtColor, dhotiColor, isPlayer = false) {
    this.id = id;
    this.xFrac = xFrac;
    this.x = 0;
    this.y = 0;
    this.shirtColor = shirtColor;
    this.dhotiColor = dhotiColor;
    this.isPlayer = isPlayer;
    this.handX = 0;
    this.handY = 0;
    this.tugPhase = Math.random() * Math.PI * 2;
    this.spoolAngle = 0;
    this.mood = 'normal'; // normal | pulling | happy | angry
    this.moodTimer = 0;
    this.speech = '';
    this.glareTargetX = 0;
  }

  triggerHappy(duration = 1.6) {
    this.mood = 'happy';
    this.moodTimer = duration;
    this.speech = 'KAI PO CHE!';
  }

  triggerAngry(playerX, duration = 3.6) {
    this.mood = 'angry';
    this.moodTimer = duration;
    this.glareTargetX = playerX;
    this.speech = ANGRY_QUIPS[Math.floor(Math.random() * ANGRY_QUIPS.length)];
  }

  update(dt, width, roofY, kite, isPulling = false, isSlack = false) {
    this.x = width * this.xFrac;
    this.y = roofY + 12; // standing right on terrace parapet

    if (this.moodTimer > 0) {
      this.moodTimer = Math.max(0, this.moodTimer - dt);
      if (this.moodTimer <= 0) {
        this.mood = 'normal';
        this.speech = '';
      }
    }

    const tugSpeed = isPulling ? 15 : isSlack ? 4 : 6.5;
    this.tugPhase += dt * tugSpeed;
    this.spoolAngle += (isPulling ? 13 : isSlack ? -10 : 2) * dt;

    // Lead hand dynamically tracks kite direction & pumps on Kheench pull
    const shoulderX = this.x;
    const shoulderY = this.y - 34;
    if (kite) {
      const ang = Math.atan2(kite.y - shoulderY, kite.x - shoulderX);
      const reach = isPulling ? 16 + Math.sin(this.tugPhase) * 6 : isSlack ? 23 : 19 + Math.sin(this.tugPhase) * 2;
      this.handX = shoulderX + Math.cos(ang) * reach;
      this.handY = shoulderY + Math.sin(ang) * reach;
    } else {
      this.handX = shoulderX + (this.xFrac < 0.5 ? 10 : -10);
      this.handY = shoulderY - 12;
    }
  }
}

export class PlayerKite {
  constructor(x, y, kiteSpec, anchorX, anchorY) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.size = 24;
    this.spec = kiteSpec;
    this.anchorX = anchorX;
    this.anchorY = anchorY;

    this.tension = 46;
    this.threadHealth = 100;
    this.invulnTimer = 1.5;
    this.tailPoints = [];
    for (let i = 0; i < 9; i++) {
      this.tailPoints.push({ x, y: y + i * 7 });
    }
  }

  getCuttingPower() {
    const speedBonus = Math.min(30, Math.hypot(this.vx, this.vy) * 0.09);
    return (this.tension * 0.85 + speedBonus) * this.spec.cutMult;
  }

  update(dt, input, wind, width, height, roofY) {
    const isKheench = input.kheench;
    const isDheel = input.dheel && !isKheench;

    if (isKheench) {
      this.tension = clamp(this.tension + 72 * dt, 12, 100);
      if (this.tension > 85) {
        // Harder overheat penalty: careless nonstop pulling frays your thread!
        this.threadHealth = clamp(this.threadHealth - (20 / this.spec.threadArmor) * dt, 0, 100);
      }
    } else if (isDheel) {
      this.tension = clamp(this.tension - 82 * dt, 10, 100);
    } else {
      this.tension += (46 - this.tension) * 2.6 * dt;
    }

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

    let ax = 0;
    let ay = 0;
    const baseAccel = (isKheench ? 750 : isDheel ? 480 : 610) * this.spec.speedMult;

    if (input.keyX !== 0 || input.keyY !== 0) {
      const mag = Math.hypot(input.keyX, input.keyY) || 1;
      ax = (input.keyX / mag) * baseAccel;
      ay = (input.keyY / mag) * baseAccel;
    } else if (input.pointerActive) {
      const dx = input.pointerX - this.x;
      const dy = input.pointerY - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const pull = Math.min(1, d / 92);
        ax = (dx / d) * baseAccel * pull;
        ay = (dy / d) * baseAccel * pull;
      }
    }

    // Authentic Wind Drift: strong gusts push your kite downwind unless you counter-steer!
    const windCarry = (isDheel ? 3.5 : isKheench ? 1.5 : 2.55) / this.spec.windStability;
    ax += wind.x * windCarry;
    ay += wind.y * windCarry + (isDheel ? -82 : isKheench ? 28 : -10);

    this.vx += ax * dt;
    this.vy += ay * dt;

    const drag = Math.pow(isKheench ? 0.16 : 0.24, dt);
    this.vx *= drag;
    this.vy *= drag;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const pad = 28;
    const maxY = roofY - 58;
    if (this.x < pad) { this.x = pad; this.vx = Math.abs(this.vx) * 0.25; }
    if (this.x > width - pad) { this.x = width - pad; this.vx = -Math.abs(this.vx) * 0.25; }
    if (this.y < 54) { this.y = 54; this.vy = Math.abs(this.vy) * 0.25; }
    if (this.y > maxY) { this.y = maxY; this.vy = -Math.abs(this.vy) * 0.25; }

    const targetAngle = clamp((this.vx + wind.x * 1.15) * 0.0022, -0.64, 0.64);
    this.angle += (targetAngle - this.angle) * Math.min(1, 9 * dt);

    this.tailPoints[0].x = this.x - Math.sin(this.angle) * this.size;
    this.tailPoints[0].y = this.y + Math.cos(this.angle) * this.size;
    for (let i = 1; i < this.tailPoints.length; i++) {
      const prev = this.tailPoints[i - 1];
      const curr = this.tailPoints[i];
      curr.x += (prev.x - curr.x) * Math.min(1, 18 * dt) + wind.x * 0.09 * dt;
      curr.y += (prev.y + 6 - curr.y) * Math.min(1, 18 * dt) + Math.sin(performance.now() * 0.012 + i) * 0.55;
    }
  }
}

export class RivalKite {
  constructor(typeKey, x, y, flyer, levelNum) {
    const spec = RIVAL_TYPES[typeKey] || RIVAL_TYPES.scout;
    this.typeKey = typeKey;
    this.spec = spec;
    this.flyer = flyer; // Linked neighboring rooftop flyer!
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.size = spec.size;
    this.anchorX = flyer.handX;
    this.anchorY = flyer.handY;
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.baseTension = spec.basePower + (levelNum - 1) * 4.2;
    this.tension = this.baseTension;
    this.counterPullTimer = 0;
    this.hitCooldown = 0;
    this.phase = Math.random() * Math.PI * 2;
    this.clashProgress = 0;
    this.clashPoint = null;
    this.tailPoints = [];
    for (let i = 0; i < 6; i++) {
      this.tailPoints.push({ x, y: y + i * 6 });
    }
  }

  getCuttingPower() {
    const speedBonus = Math.min(20, Math.hypot(this.vx, this.vy) * 0.065);
    const surge = this.counterPullTimer > 0 ? 14 : 0;
    return this.tension * 0.8 + speedBonus + surge;
  }

  update(dt, player, wind, width, roofY) {
    this.anchorX = this.flyer.handX;
    this.anchorY = this.flyer.handY;
    this.phase += dt * (this.typeKey === 'striker' ? 2.8 : 1.9);
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    if (this.counterPullTimer > 0) this.counterPullTimer = Math.max(0, this.counterPullTimer - dt);

    // Periodic aggressive counter-pull bursts make duels harder and more tactical!
    if (Math.random() < 0.012 && this.counterPullTimer <= 0) {
      this.counterPullTimer = 1.1;
    }
    this.tension = this.baseTension + (this.counterPullTimer > 0 ? 16 : 0);

    if (!this.clashPoint && this.clashProgress > 0) {
      this.clashProgress = Math.max(0, this.clashProgress - dt * 1.6);
    }
    this.clashPoint = null;

    let tx = this.x;
    let ty = this.y;

    if (this.typeKey === 'striker' || this.typeKey === 'champion') {
      // Actively hunts the player's string mid-section!
      tx = player.x * 0.68 + player.anchorX * 0.32 + Math.sin(this.phase) * 90;
      ty = Math.min(roofY - 105, player.y + 32 + Math.cos(this.phase * 1.35) * 58);
    } else if (this.typeKey === 'drifter') {
      tx = width * 0.5 + Math.sin(this.phase * 0.72) * (width * 0.38);
      ty = 100 + Math.cos(this.phase * 1.05) * 56;
    } else {
      tx = this.flyer.x + Math.sin(this.phase * 0.95) * 165;
      ty = Math.max(88, roofY * 0.4 + Math.cos(this.phase * 1.15) * 86);
    }

    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = this.spec.speed * (this.counterPullTimer > 0 ? 1.16 : 1.0);

    this.vx += ((dx / d) * speed - this.vx) * Math.min(1, 2.7 * dt) + wind.x * 0.4 * dt;
    this.vy += ((dy / d) * speed - this.vy) * Math.min(1, 2.7 * dt) + wind.y * 0.3 * dt;

    this.x = clamp(this.x + this.vx * dt, 34, width - 34);
    this.y = clamp(this.y + this.vy * dt, 62, roofY - 82);
    this.angle = clamp((this.vx + wind.x * 0.8) * 0.0025, -0.58, 0.58);

    this.tailPoints[0].x = this.x - Math.sin(this.angle) * this.size;
    this.tailPoints[0].y = this.y + Math.cos(this.angle) * this.size;
    for (let i = 1; i < this.tailPoints.length; i++) {
      const prev = this.tailPoints[i - 1];
      const curr = this.tailPoints[i];
      curr.x += (prev.x - curr.x) * Math.min(1, 16 * dt) + wind.x * 0.06 * dt;
      curr.y += (prev.y + 6 - curr.y) * Math.min(1, 16 * dt);
    }
  }
}

export class BirdFlock {
  constructor(fromLeft, y, width, levelNum) {
    this.fromLeft = fromLeft;
    this.dir = fromLeft ? 1 : -1;
    this.x = fromLeft ? -45 : width + 45;
    this.y = y;
    this.bandRadius = 28;
    this.speed = 180 + levelNum * 12 + Math.random() * 45;
    this.warningTimer = Math.max(1.25, 1.75 - levelNum * 0.06);
    this.flap = Math.random() * Math.PI * 2;
    this.damagedPlayer = false;
    this.dodgedAwarded = false;
    this.offsets = [
      { dx: 0, dy: 0 },
      { dx: -18 * this.dir, dy: -11 },
      { dx: -20 * this.dir, dy: 12 },
      { dx: -38 * this.dir, dy: -4 },
      { dx: -40 * this.dir, dy: 10 }
    ];
  }

  update(dt) {
    this.flap += dt * 13;
    if (this.warningTimer > 0) {
      this.warningTimer = Math.max(0, this.warningTimer - dt);
      return;
    }
    this.x += this.dir * this.speed * dt;
    this.y += Math.sin(this.flap * 0.45) * 14 * dt;
  }
}

export class SeveredKite {
  constructor(rival) {
    this.x = rival.x;
    this.y = rival.y;
    this.vx = rival.vx * 0.35 + (Math.random() - 0.5) * 55;
    this.vy = -30 - Math.random() * 25;
    this.angle = rival.angle;
    this.spin = (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 2.2);
    this.size = rival.size;
    this.spec = rival.spec;
    this.life = 5.2;
    this.lootable = true;
    this.pulse = 0;
  }

  update(dt, wind) {
    this.life -= dt;
    this.pulse += dt * 6;
    this.vx += wind.x * 0.65 * dt;
    this.vy += 26 * dt;
    this.vx *= Math.pow(0.65, dt);
    this.vy = Math.min(90, this.vy);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += this.spin * dt;
  }
}

export class Shockwave {
  constructor(x, y, color = '#fde047', maxRadius = 80) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.radius = 8;
    this.maxRadius = maxRadius;
    this.life = 0.34;
    this.maxLife = 0.34;
  }

  update(dt) {
    this.life -= dt;
    const progress = 1 - this.life / this.maxLife;
    this.radius = 8 + (this.maxRadius - 8) * (1 - Math.pow(1 - progress, 3));
  }
}

export class Particle {
  constructor(x, y, vx, vy, color, size, life, shape = 'circle', gravity = 120) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.color = color;
    this.size = size;
    this.life = life;
    this.maxLife = life;
    this.shape = shape;
    this.gravity = gravity;
    this.rot = Math.random() * Math.PI * 2;
    this.vrot = (Math.random() - 0.5) * 11;
  }

  update(dt) {
    this.life -= dt;
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.vrot * dt;
  }
}

export class FloatingText {
  constructor(x, y, text, color = '#fde047', scale = 1.0) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.scale = scale;
    this.life = 1.3;
    this.maxLife = 1.3;
  }

  update(dt) {
    this.life -= dt;
    this.y -= 44 * dt;
  }
}
