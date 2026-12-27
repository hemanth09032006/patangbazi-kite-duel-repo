// Telugu Sankranti 2D Renderer: Animated Rooftop Kite-Flyers (moving hands & angry neighbor glares), Mango Toranalu, Gopuram Skyline & Bhogi Fire

import { getStringControlPoint, lerp, lerpColor, yToAltitudeMeters } from './physics.js';
import { SKY_THEMES } from './config.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 960;
    this.height = 600;
    this.dpr = 1;
    this.stars = Array.from({ length: 72 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.64,
      r: 0.7 + Math.random() * 1.5,
      twinkle: Math.random() * Math.PI * 2
    }));
    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: (i / 6) * 1.25,
      y: 0.1 + Math.random() * 0.32,
      scale: 0.7 + Math.random() * 0.85,
      speed: 0.008 + Math.random() * 0.012
    }));
    this.windRibbons = Array.from({ length: 18 }, () => ({
      x: Math.random(),
      y: 0.08 + Math.random() * 0.65,
      len: 52 + Math.random() * 76,
      phase: Math.random() * Math.PI * 2
    }));
    this.lanterns = Array.from({ length: 14 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.75,
      r: 3.5 + Math.random() * 4.2,
      speed: 0.014 + Math.random() * 0.02,
      sway: Math.random() * Math.PI * 2
    }));
    this.backSkyline = this._generateSkyline(68, 52, 0.07);
  }

  _generateSkyline(baseH, varH, minW) {
    const items = [];
    let cursor = -0.02;
    let idx = 0;
    while (cursor < 1.06) {
      const w = minW + Math.random() * 0.068;
      const h = baseH + Math.random() * varH;
      const hasGopuram = idx === 3 || idx === 10;
      const hasTank = !hasGopuram && Math.random() < 0.35;
      items.push({ x: cursor, w, h, hasGopuram, hasTank });
      cursor += w - 0.004;
      idx++;
    }
    return items;
  }

  resize(width, height) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, width);
    this.height = Math.max(300, height);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _sampleSky(skyIndexFloat) {
    const len = SKY_THEMES.length;
    const wrapped = ((skyIndexFloat % len) + len) % len;
    const idxA = Math.floor(wrapped);
    const idxB = (idxA + 1) % len;
    const t = wrapped - idxA;
    const a = SKY_THEMES[idxA];
    const b = SKY_THEMES[idxB];
    return {
      top: lerpColor(a.top, b.top, t),
      mid: lerpColor(a.mid, b.mid, t),
      horizon: lerpColor(a.horizon, b.horizon, t),
      sunColor: t < 0.5 ? a.sunColor : b.sunColor,
      sunY: lerp(a.sunY, b.sunY, t),
      stars: lerp(a.stars, b.stars, t),
      lanternsAlpha: lerp(a.lanterns ? 1 : 0, b.lanterns ? 1 : 0, t),
      windowGlow: lerp(a.windowGlow, b.windowGlow, t),
      roofBack: lerpColor(a.roofBack, b.roofBack, t),
      roofFront: lerpColor(a.roofFront, b.roofFront, t)
    };
  }

  render(state, nowSec) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const roofY = h - 78;
    const sky = this._sampleSky(state.skyProgress);

    ctx.save();
    if (state.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    this._drawSky(ctx, w, h, sky, nowSec, state.wind);
    this._drawWindRibbons(ctx, w, h, state.wind, nowSec);
    this._drawAltitudeRuler(ctx, w, roofY, state.player, state.targetHeight);
    this._drawBirdFlocks(ctx, w, state.birds, nowSec);

    // Distant Telugu town skyline (with Temple Gopurams)
    this._drawBackSkyline(ctx, w, h, sky, state.bhogiFire, nowSec);

    // Strings anchored directly to each flyer's animated hand!
    for (const r of state.rivals) {
      this._drawString(ctx, r.anchorX, r.anchorY, r.x, r.y, r.tension, state.wind.x, false, r.clashProgress);
    }
    if (state.player) {
      const p = state.player;
      this._drawString(ctx, p.anchorX, p.anchorY, p.x, p.y, p.tension, state.wind.x, true, 1 - p.threadHealth / 100);
    }

    // Active Pech Clash Arcs
    for (const r of state.rivals) {
      if (r.clashPoint && r.clashProgress > 0.02) {
        this._drawPechArc(ctx, r.clashPoint.x, r.clashPoint.y, r.clashProgress);
      }
    }

    // Cut kites drifting with golden loot halo
    for (const sk of state.severedKites) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, sk.life / 1.4));
      if (sk.lootable) {
        const ringR = sk.size + 10 + Math.sin(sk.pulse) * 4;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(sk.x, sk.y, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      this._drawKiteBody(ctx, sk.x, sk.y, sk.angle, sk.size, sk.spec.primary, sk.spec.secondary, sk.spec.accent, false, false, 'diamond');
      ctx.restore();
    }

    // Rival kites
    for (const r of state.rivals) {
      this._drawTail(ctx, r.tailPoints, r.spec.secondary);
      this._drawKiteBody(ctx, r.x, r.y, r.angle, r.size, r.spec.primary, r.spec.secondary, r.spec.accent, r.typeKey === 'champion', false, 'diamond');
      if (r.maxHp > 1) this._drawBossHp(ctx, r);
    }

    // Player kite
    if (state.player) {
      const p = state.player;
      const blink = p.invulnTimer > 0 && Math.floor(nowSec * 14) % 2 === 0;
      ctx.save();
      if (blink) ctx.globalAlpha = 0.52;
      this._drawTail(ctx, p.tailPoints, p.spec.secondary);
      this._drawKiteBody(ctx, p.x, p.y, p.angle, p.size, p.spec.primary, p.spec.secondary, p.spec.accent, false, true, p.spec.motif);
      ctx.restore();
    }

    // Foreground Terraces, Mango-Leaf Toranalu, Muggulu & Animated Flyers!
    this._drawForegroundTerraces(ctx, w, h, roofY, sky, state.wind, nowSec);
    if (state.neighborFlyers) {
      for (const nf of state.neighborFlyers) {
        const linkedRival = state.rivals.find((r) => r.flyer === nf) || null;
        this._drawFlyer(ctx, nf, linkedRival, state.playerFlyer, nowSec);
      }
    }
    if (state.playerFlyer) {
      this._drawFlyer(ctx, state.playerFlyer, state.player, null, nowSec);
    }

    this._drawShockwaves(ctx, state.shockwaves);
    this._drawParticles(ctx, state.particles);
    this._drawFloatingTexts(ctx, state.floatingTexts);

    ctx.restore();
  }

  _drawFlyer(ctx, flyer, kite, playerFlyer, nowSec) {
    const x = flyer.x;
    const baseY = flyer.y;
    const isAngry = flyer.mood === 'angry';
    const isHappy = flyer.mood === 'happy';
    const bounce = isHappy ? Math.abs(Math.sin(nowSec * 12)) * 7 : isAngry ? Math.sin(nowSec * 28) * 1.8 : 0;
    const y = baseY - bounce;

    // Direction the flyer faces (neighbors glare directly at player when angry!)
    let facing = 1;
    if (isAngry && playerFlyer) {
      facing = playerFlyer.x >= x ? 1 : -1;
    } else if (kite) {
      facing = kite.x >= x ? 1 : -1;
    } else {
      facing = flyer.xFrac < 0.5 ? 1 : -1;
    }

    ctx.save();

    // Subtle ground shadow on terrace
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, baseY + 2, 13, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs (dhoti / trousers)
    ctx.strokeStyle = flyer.dhotiColor;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 16);
    ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 4, y - 16);
    ctx.lineTo(x + 6, y);
    ctx.stroke();

    // Torso (festive Kurta)
    ctx.fillStyle = flyer.shirtColor;
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 38, 16, 23, 5);
    ctx.fill();
    // Festive gold collar trim
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 3, y - 37);
    ctx.lineTo(x, y - 30);
    ctx.lineTo(x + 3, y - 37);
    ctx.stroke();

    // Head
    const headY = y - 46;
    ctx.fillStyle = isAngry ? '#fca5a5' : '#eab676';
    ctx.beginPath();
    ctx.arc(x, headY, 8.2, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(x, headY - 2, 8.3, Math.PI, Math.PI * 2);
    ctx.fill();

    // Facial Expression (Eyes, Angry Eyebrows when cut, Smile when celebrating)
    const eyeX = x + facing * 3;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(eyeX - 2, headY, 1.3, 0, Math.PI * 2);
    ctx.arc(eyeX + 2.4, headY, 1.3, 0, Math.PI * 2);
    ctx.fill();

    if (isAngry) {
      // Sharp furrowed angry eyebrows glaring at player!
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(eyeX - 4.5, headY - 3.5);
      ctx.lineTo(eyeX - 0.5, headY - 1.5);
      ctx.moveTo(eyeX + 4.8, headY - 3.5);
      ctx.lineTo(eyeX + 1, headY - 1.5);
      ctx.stroke();
      // Angry shouting mouth
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(eyeX, headY + 3.8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (isHappy) {
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(eyeX, headY + 2, 3, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    }

    // Animated Arms!
    const shY = y - 34;
    ctx.strokeStyle = '#eab676';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';

    if (isAngry) {
      // Neighbor waves clenched fist angrily toward player!
      const waveY = Math.sin(nowSec * 18) * 5;
      ctx.beginPath();
      ctx.moveTo(x + facing * 5, shY);
      ctx.lineTo(x + facing * 17, shY - 10 + waveY);
      ctx.moveTo(x - facing * 5, shY);
      ctx.lineTo(x - facing * 12, shY + 8);
      ctx.stroke();
      // Clenched fist
      ctx.fillStyle = '#eab676';
      ctx.beginPath();
      ctx.arc(x + facing * 18, shY - 10 + waveY, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (isHappy) {
      // Both arms raised cheering!
      ctx.beginPath();
      ctx.moveTo(x - 6, shY);
      ctx.lineTo(x - 15, shY - 16);
      ctx.moveTo(x + 6, shY);
      ctx.lineTo(x + 15, shY - 16);
      ctx.stroke();
    } else {
      // Lead arm holding & pulling the live manja string!
      ctx.beginPath();
      ctx.moveTo(x + facing * 4, shY);
      ctx.lineTo(flyer.handX, flyer.handY);
      ctx.stroke();

      // Second arm holding the rotating Firki / Chakri spool!
      const spoolX = x - facing * 13;
      const spoolY = shY + 5;
      ctx.beginPath();
      ctx.moveTo(x - facing * 4, shY);
      ctx.lineTo(spoolX, spoolY);
      ctx.stroke();

      // Rotating wooden Firki spool in hand
      ctx.save();
      ctx.translate(spoolX, spoolY);
      ctx.rotate(flyer.spoolAngle);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 0); ctx.lineTo(4, 0);
      ctx.moveTo(0, -4); ctx.lineTo(0, 4);
      ctx.stroke();
      ctx.restore();
    }

    // Speech bubble for angry neighbor or celebrating player!
    if (flyer.speech) {
      ctx.font = '800 11px Inter, sans-serif';
      const tw = ctx.measureText(flyer.speech).width + 16;
      const bx = x - tw / 2;
      const by = headY - 34;
      ctx.fillStyle = isAngry ? 'rgba(220, 38, 38, 0.94)' : 'rgba(249, 115, 22, 0.94)';
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 22, 10);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#fffbeb';
      ctx.textAlign = 'center';
      ctx.fillText(flyer.speech, x, by + 14.5);
    }

    ctx.restore();
  }

  _drawBackSkyline(ctx, w, h, sky, bhogiFire, nowSec) {
    ctx.save();
    ctx.fillStyle = sky.roofBack;
    for (const b of this.backSkyline) {
      const bx = b.x * w;
      const bw = b.w * w;
      const by = h - b.h;
      ctx.fillRect(bx, by, bw, b.h);
      if (b.hasTank) ctx.fillRect(bx + bw * 0.25, by - 11, bw * 0.3, 11);
      if (b.hasGopuram) {
        // Traditional South Indian / Telugu Temple Gopuram silhouette
        ctx.beginPath();
        ctx.moveTo(bx + bw * 0.15, by);
        ctx.lineTo(bx + bw * 0.38, by - 36);
        ctx.lineTo(bx + bw * 0.62, by - 36);
        ctx.lineTo(bx + bw * 0.85, by);
        ctx.closePath();
        ctx.fill();
        // Kalasam spire
        ctx.fillRect(bx + bw * 0.47, by - 43, bw * 0.06, 7);
      }
    }

    // Warm Bhogi Manta bonfire glow on Level 1 (Bhogi Morning)
    if (bhogiFire) {
      const fx = w * 0.28;
      const fy = h - 78;
      const flicker = 36 + Math.sin(nowSec * 14) * 6;
      const fg = ctx.createRadialGradient(fx, fy, 4, fx, fy, flicker);
      fg.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
      fg.addColorStop(0.5, 'rgba(249, 115, 22, 0.35)');
      fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawForegroundTerraces(ctx, w, h, roofY, sky, wind, nowSec) {
    ctx.save();
    // Three distinct adjacent rooftop terraces (Left Neighbor | Your Center Terrace | Right Neighbor)
    const terraces = [
      { x: 0, w: w * 0.3, y: roofY + 6, color: sky.roofFront },
      { x: w * 0.31, w: w * 0.38, y: roofY, color: sky.roofFront },
      { x: w * 0.7, w: w * 0.3, y: roofY + 6, color: sky.roofFront }
    ];

    for (const t of terraces) {
      ctx.fillStyle = t.color;
      ctx.fillRect(t.x, t.y, t.w, h - t.y);
      // Terrace parapet ledge
      ctx.fillStyle = 'rgba(255, 251, 235, 0.14)';
      ctx.fillRect(t.x, t.y, t.w, 4);
    }

    // Subtle Muggulu (Telugu Sankranti chalk pattern) dots along center terrace parapet
    ctx.fillStyle = 'rgba(255, 251, 235, 0.45)';
    for (let i = 0; i < 9; i++) {
      const mx = w * 0.34 + (i / 8) * (w * 0.32);
      ctx.beginPath();
      ctx.arc(mx, roofY + 18, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Festive Mango-leaf & Marigold Toranalu across rooftops
    const flagCount = Math.max(14, Math.floor(w / 48));
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, roofY + 12);
    ctx.quadraticCurveTo(w * 0.5, roofY + 26, w, roofY + 12);
    ctx.stroke();

    for (let i = 1; i < flagCount; i++) {
      const t = i / flagCount;
      const fx = t * w;
      const fy = roofY + 12 + Math.sin(t * Math.PI) * 14;
      const flutter = Math.sin(nowSec * 6.5 + i) * 3 + wind.x * 0.04;
      if (i % 3 === 0) {
        // Marigold flower
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(fx, fy + 4, 4.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Green mango leaf
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.moveTo(fx - 3.5, fy);
        ctx.lineTo(fx + 3.5, fy);
        ctx.lineTo(fx + flutter, fy + 11);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawAltitudeRuler(ctx, w, roofY, player, targetHeight) {
    const rightX = w - 16;
    const topY = 64;
    const bottomY = roofY - 46;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.font = '700 10px Inter, sans-serif';
    ctx.textAlign = 'right';

    [50, 100, 150, 200].forEach((m) => {
      const ratio = (m - 15) / 225;
      const y = bottomY - ratio * (bottomY - topY);
      ctx.beginPath();
      ctx.moveTo(rightX - 10, y);
      ctx.lineTo(rightX, y);
      ctx.stroke();
      ctx.fillText(`${m}m`, rightX - 14, y + 3);
    });

    if (targetHeight) {
      const tr = (targetHeight - 15) / 225;
      const ty = bottomY - tr * (bottomY - topY);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(w - 75, ty);
      ctx.lineTo(rightX, ty);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (player) {
      const alt = yToAltitudeMeters(player.y, roofY);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(rightX - 4, player.y);
      ctx.lineTo(rightX + 4, player.y - 4);
      ctx.lineTo(rightX + 4, player.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillText(`${alt}m`, rightX - 10, player.y + 3);
    }
    ctx.restore();
  }

  _drawSky(ctx, w, h, sky, nowSec, wind) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, sky.top);
    grad.addColorStop(0.58, sky.mid);
    grad.addColorStop(1, sky.horizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (sky.stars > 0.02) {
      ctx.save();
      for (const s of this.stars) {
        const a = sky.stars * (0.45 + 0.55 * Math.sin(nowSec * 2.4 + s.twinkle));
        ctx.fillStyle = `rgba(255, 255, 255, ${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const sunX = w * 0.78;
    const sunY = h * sky.sunY;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
    sunGlow.addColorStop(0, sky.sunColor);
    sunGlow.addColorStop(0.35, 'rgba(254, 240, 138, 0.34)');
    sunGlow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
    ctx.fill();

    const cloudAlpha = Math.max(0.06, 0.24 * (1 - sky.lanternsAlpha * 0.7));
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${cloudAlpha.toFixed(2)})`;
    const dir = wind.x >= 0 ? 1 : -1;
    for (const c of this.clouds) {
      const cx = (((c.x + nowSec * c.speed * dir) % 1.3) + 1.3) % 1.3 - 0.15;
      const px = cx * w;
      const py = c.y * h;
      const r = 28 * c.scale;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.arc(px + r * 0.9, py - r * 0.25, r * 0.85, 0, Math.PI * 2);
      ctx.arc(px + r * 1.8, py, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (sky.lanternsAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = sky.lanternsAlpha;
      for (const l of this.lanterns) {
        const ly = (((l.y - nowSec * l.speed) % 0.84) + 0.84) % 0.84;
        const lx = l.x * w + Math.sin(nowSec * 1.2 + l.sway) * 18;
        const py = ly * h;
        const lg = ctx.createRadialGradient(lx, py, 1, lx, py, l.r * 3.4);
        lg.addColorStop(0, 'rgba(254, 240, 138, 0.96)');
        lg.addColorStop(0.42, 'rgba(249, 115, 22, 0.45)');
        lg.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, py, l.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawWindRibbons(ctx, w, h, wind, nowSec) {
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    const speedNorm = Math.min(1.6, Math.hypot(wind.x, wind.y) / 85);
    for (const r of this.windRibbons) {
      const drift = (r.x + nowSec * wind.x * 0.0028) % 1.2;
      const x = ((drift + 1.2) % 1.2 - 0.1) * w;
      const y = r.y * h + Math.sin(nowSec * 2.4 + r.phase) * 8;
      const dx = (wind.x >= 0 ? 1 : -1) * r.len * (0.7 + speedNorm * 0.5);
      const grad = ctx.createLinearGradient(x, y, x + dx, y);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.5, `rgba(255, 255, 255, ${(0.18 + speedNorm * 0.16).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + dx * 0.5, y - 7, x + dx, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBirdFlocks(ctx, w, flocks, nowSec) {
    if (!flocks.length) return;
    ctx.save();
    for (const f of flocks) {
      if (f.warningTimer > 0) {
        const pulse = 0.45 + 0.45 * Math.sin(nowSec * 14);
        ctx.fillStyle = `rgba(239, 68, 68, ${(0.15 * pulse).toFixed(2)})`;
        ctx.fillRect(0, f.y - f.bandRadius, w, f.bandRadius * 2);

        ctx.strokeStyle = `rgba(254, 202, 202, ${(0.68 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(0, f.y);
        ctx.lineTo(w, f.y);
        ctx.stroke();
        ctx.setLineDash([]);

        const badgeX = f.fromLeft ? 94 : w - 94;
        ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
        ctx.beginPath();
        ctx.roundRect(badgeX - 80, f.y - 14, 160, 28, 14);
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.font = '800 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.fromLeft ? '⚠ BIRDS → DUCK DOWN' : '← BIRDS ⚠ DUCK DOWN', badgeX, f.y + 4);
        continue;
      }

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      const wing = Math.sin(f.flap) * 7;
      for (const o of f.offsets) {
        const bx = f.x + o.dx;
        const by = f.y + o.dy;
        ctx.beginPath();
        ctx.moveTo(bx - 9, by - wing);
        ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 3, by - 4, bx + 9, by - wing);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawPechArc(ctx, x, y, progress) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();
  }

  _drawString(ctx, ax, ay, kx, ky, tension, windX, isPlayer, damageFrac = 0) {
    const cp = getStringControlPoint(ax, ay, kx, ky, tension, windX);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cp.cx, cp.cy, kx, ky);
    if (isPlayer) {
      if (damageFrac > 0.65) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2.5;
      } else if (tension >= 62) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
      } else {
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.92)';
        ctx.lineWidth = 1.7;
      }
    } else {
      ctx.strokeStyle = damageFrac > 0.08 ? '#fb7185' : 'rgba(226, 232, 240, 0.56)';
      ctx.lineWidth = damageFrac > 0.08 ? 2.3 : 1.3;
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawTail(ctx, pts, color) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  _drawKiteBody(ctx, x, y, angle, s, primary, secondary, accent, glow = false, isPlayer = false, motif = 'diamond') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (glow) {
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 18;
    }

    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.86, 0);
    ctx.lineTo(0, s * 1.05);
    ctx.lineTo(-s * 0.86, 0);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.fill();

    if (motif === 'split') {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.86, 0);
      ctx.lineTo(0, s * 1.05);
      ctx.closePath();
      ctx.fillStyle = secondary;
      ctx.fill();
    } else if (motif === 'wing') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.65, -s * 0.22);
      ctx.lineTo(0, s * 0.15);
      ctx.lineTo(s * 0.65, -s * 0.22);
      ctx.lineTo(0, -s * 0.45);
      ctx.closePath();
      ctx.fillStyle = secondary;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.54);
      ctx.lineTo(s * 0.48, 0);
      ctx.lineTo(0, s * 0.54);
      ctx.lineTo(-s * 0.48, 0);
      ctx.closePath();
      ctx.fillStyle = secondary;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, -s * 0.2);
      ctx.lineTo(s * 0.2, 0);
      ctx.lineTo(0, s * 0.2);
      ctx.lineTo(-s * 0.2, 0);
      ctx.closePath();
      ctx.fillStyle = accent;
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s * 1.05);
    ctx.moveTo(-s * 0.86, 0);
    ctx.quadraticCurveTo(0, -s * 0.36, s * 0.86, 0);
    ctx.stroke();

    ctx.strokeStyle = isPlayer ? '#ffffff' : 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = isPlayer ? 2.1 : 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.86, 0);
    ctx.lineTo(0, s * 1.05);
    ctx.lineTo(-s * 0.86, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, s * 1.02);
    ctx.lineTo(-s * 0.24, s * 1.38);
    ctx.lineTo(s * 0.24, s * 1.38);
    ctx.closePath();
    ctx.fillStyle = secondary;
    ctx.fill();

    ctx.restore();
  }

  _drawBossHp(ctx, rival) {
    const bw = 40;
    const bh = 5;
    const bx = rival.x - bw / 2;
    const by = rival.y - rival.size - 15;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(bx, by, bw * (rival.hp / rival.maxHp), bh);
    ctx.restore();
  }

  _drawShockwaves(ctx, waves) {
    ctx.save();
    for (const sw of waves) {
      const a = Math.max(0, sw.life / sw.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3 * a + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    ctx.save();
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      if (pt.shape === 'confetti') {
        ctx.fillRect(-pt.size, -pt.size * 0.5, pt.size * 2, pt.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const a = Math.max(0, Math.min(1, ft.life / (ft.maxLife * 0.5)));
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.round(18 * ft.scale)}px Inter, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(9, 13, 26, 0.88)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }
}
