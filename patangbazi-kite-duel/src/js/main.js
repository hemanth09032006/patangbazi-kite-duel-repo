// App bootstrap, 8-Level & Kite Unlock UI, Keyboard/Pointer/Touch controls

import { KITES, LEVELS } from './config.js';
import { PatangGame } from './game.js';

function initApp() {
  const shell = document.getElementById('game-shell');
  const canvas = document.getElementById('game-canvas');

  const els = {
    score: document.getElementById('hud-score'),
    level: document.getElementById('hud-level'),
    height: document.getElementById('hud-height'),
    lives: document.getElementById('hud-lives'),
    windArrow: document.getElementById('hud-wind-arrow'),
    windText: document.getElementById('hud-wind-text'),
    goalPill: document.getElementById('goal-pill'),
    alertBanner: document.getElementById('alert-banner'),
    threadFill: document.getElementById('thread-fill'),
    threadPct: document.getElementById('thread-pct'),
    tensionFill: document.getElementById('tension-fill'),
    stanceTag: document.getElementById('stance-tag'),
    btnMute: document.getElementById('btn-mute'),
    btnPause: document.getElementById('btn-pause'),
    btnHelp: document.getElementById('btn-help'),
    btnKheench: document.getElementById('btn-kheench'),
    btnDheel: document.getElementById('btn-dheel'),
    menuOverlay: document.getElementById('menu-overlay'),
    pauseOverlay: document.getElementById('pause-overlay'),
    helpOverlay: document.getElementById('help-overlay'),
    levelClearOverlay: document.getElementById('levelclear-overlay'),
    gameoverOverlay: document.getElementById('gameover-overlay'),
    levelGrid: document.getElementById('level-grid'),
    levelBriefText: document.getElementById('level-brief-text'),
    levelBriefReward: document.getElementById('level-brief-reward'),
    kiteGrid: document.getElementById('kite-grid'),
    btnStart: document.getElementById('btn-start'),
    btnResume: document.getElementById('btn-resume'),
    btnRestartPause: document.getElementById('btn-restart-pause'),
    btnMenuPause: document.getElementById('btn-menu-pause'),
    btnCloseHelp: document.getElementById('btn-close-help'),
    btnNextLevel: document.getElementById('btn-next-level'),
    btnMenuWin: document.getElementById('btn-menu-win'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnChangeKite: document.getElementById('btn-change-kite'),
    lcTitle: document.getElementById('lc-title'),
    lcScore: document.getElementById('lc-score'),
    lcHeight: document.getElementById('lc-height'),
    lcThread: document.getElementById('lc-thread'),
    lcCuts: document.getElementById('lc-cuts'),
    unlockBox: document.getElementById('unlock-box'),
    unlockImg: document.getElementById('unlock-img'),
    unlockName: document.getElementById('unlock-name'),
    unlockDesc: document.getElementById('unlock-desc'),
    goScore: document.getElementById('go-score'),
    goBest: document.getElementById('go-best'),
    goHeight: document.getElementById('go-height'),
    goCuts: document.getElementById('go-cuts')
  };

  let helpOpenedFromPlay = false;
  let alertTimeout = null;

  const ui = {
    updateHud(data) {
      els.score.textContent = data.score.toLocaleString();
      els.level.textContent = `L${data.level} · ${data.levelName}`;
      els.height.textContent = `${data.height} m`;

      const cutDone = data.cuts >= data.targetCuts ? '✓' : '';
      const htDone = data.peakHeight >= data.targetHeight ? '✓' : '';
      els.goalPill.textContent = `Goal: Cut ${data.cuts}/${data.targetCuts} ${cutDone} · Reach ${data.targetHeight}m Height (Peak ${data.peakHeight}m) ${htDone}`;

      const lifeNodes = els.lives.children;
      for (let i = 0; i < lifeNodes.length; i++) {
        lifeNodes[i].classList.toggle('lost', i >= data.lives);
      }

      const windAngleDeg = Math.round((Math.atan2(data.windY, data.windX) * 180) / Math.PI);
      const windKmh = Math.max(8, Math.round(Math.hypot(data.windX, data.windY) * 0.28));
      const windDirLabel = data.windX >= 0 ? 'East' : 'West';
      els.windArrow.style.transform = `rotate(${windAngleDeg}deg)`;
      els.windText.textContent = `${windDirLabel} ${windKmh} km/h`;

      const hp = Math.round(data.threadHealth);
      els.threadFill.style.width = `${hp}%`;
      els.threadPct.textContent = `${hp}%`;
      els.tensionFill.style.width = `${Math.round(data.tension)}%`;

      els.stanceTag.classList.remove('kheench', 'dheel');
      if (data.stance === 'kheench') {
        els.stanceTag.textContent = 'PULLING (KHEENCH)';
        els.stanceTag.classList.add('kheench');
      } else if (data.stance === 'dheel') {
        els.stanceTag.textContent = 'RELEASING (DHEEL)';
        els.stanceTag.classList.add('dheel');
      } else {
        els.stanceTag.textContent = 'GLIDING';
      }
    },
    showAlert(text, variant = 'danger') {
      els.alertBanner.textContent = text;
      els.alertBanner.classList.remove('wind');
      if (variant === 'wind') els.alertBanner.classList.add('wind');
      els.alertBanner.classList.add('visible');
      if (alertTimeout) clearTimeout(alertTimeout);
      alertTimeout = setTimeout(() => els.alertBanner.classList.remove('visible'), 2500);
    },
    showPause(show) {
      els.pauseOverlay.classList.toggle('hidden', !show);
    },
    showLevelComplete(info) {
      els.lcTitle.textContent = `Level ${info.level} Cleared — ${info.levelName}!`;
      els.lcScore.textContent = info.score.toLocaleString();
      els.lcHeight.textContent = `${info.peakHeight} m`;
      els.lcThread.textContent = `${info.threadLeft}%`;
      els.lcCuts.textContent = String(info.cuts);

      if (info.unlockedKite) {
        els.unlockImg.src = info.unlockedKite.image;
        els.unlockImg.alt = info.unlockedKite.name;
        els.unlockName.textContent = `New Kite Unlocked: ${info.unlockedKite.name}`;
        els.unlockDesc.textContent = `${info.unlockedKite.sizeLabel} · ${info.unlockedKite.threadLabel} (${info.unlockedKite.windHandling})`;
        els.unlockBox.classList.add('visible');
      } else {
        els.unlockBox.classList.remove('visible');
      }

      els.btnNextLevel.style.display = info.hasNext ? 'inline-block' : 'none';
      els.levelClearOverlay.classList.remove('hidden');
      renderSelectionUI();
    },
    showGameOver(stats) {
      els.goScore.textContent = stats.score.toLocaleString();
      els.goBest.textContent = stats.bestScore.toLocaleString();
      els.goHeight.textContent = `${stats.peakHeight} m`;
      els.goCuts.textContent = String(stats.cuts);
      els.gameoverOverlay.classList.remove('hidden');
    }
  };

  const game = new PatangGame(canvas, ui);

  function renderSelectionUI() {
    els.levelGrid.innerHTML = '';
    LEVELS.forEach((lvl) => {
      const locked = lvl.level > game.progress.unlockedLevel;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-btn${lvl.level === game.selectedLevel ? ' selected' : ''}${locked ? ' locked' : ''}`;
      btn.disabled = locked;
      btn.innerHTML = `
        <span class="level-num">${locked ? '🔒 ' : ''}Lv ${lvl.level}</span>
        <span class="level-sub">${lvl.shortName}</span>
      `;
      if (!locked) {
        btn.addEventListener('click', () => {
          game.selectLevel(lvl.level);
          renderSelectionUI();
        });
      }
      els.levelGrid.appendChild(btn);
    });

    const activeLvl = LEVELS[game.selectedLevel - 1];
    els.levelBriefText.textContent = `Level ${activeLvl.level} (${activeLvl.name}): ${activeLvl.summary}`;
    const rewardKite = activeLvl.unlocksKite ? KITES.find((k) => k.id === activeLvl.unlocksKite) : null;
    els.levelBriefReward.textContent = rewardKite ? `Unlocks: ${rewardKite.name} Kite` : `Stage ${activeLvl.level} of ${LEVELS.length}`;

    els.kiteGrid.innerHTML = '';
    KITES.forEach((kite) => {
      const locked = kite.unlockLevel > game.progress.unlockedLevel;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `kite-card${kite.id === game.selectedKite.id ? ' selected' : ''}${locked ? ' locked' : ''}`;
      card.disabled = locked;
      card.innerHTML = `
        <div class="kite-thumb-wrap">
          <img class="kite-thumb" src="${kite.image}" alt="${kite.name} kite" />
          ${locked ? `<div class="lock-pill">🔒<br/>Unlock at Lv ${kite.unlockLevel}</div>` : ''}
        </div>
        <div class="kite-name">${kite.name}</div>
        <div class="kite-size">${kite.sizeLabel}</div>
        <div class="spec-lines">
          <div><span>Thread</span><strong>${kite.threadLabel}</strong></div>
          <div><span>Control</span><strong>${kite.controlLabel}</strong></div>
          <div><span>Wind</span><strong>${kite.windHandling}</strong></div>
        </div>
      `;
      if (!locked) {
        card.addEventListener('click', () => {
          game.selectKite(kite.id);
          renderSelectionUI();
        });
      }
      els.kiteGrid.appendChild(card);
    });
  }

  renderSelectionUI();

  function handleResize() {
    const rect = shell.getBoundingClientRect();
    game.resize(rect.width, rect.height);
  }
  window.addEventListener('resize', handleResize);
  handleResize();

  els.btnStart.addEventListener('click', () => {
    els.menuOverlay.classList.add('hidden');
    game.startLevel(game.selectedLevel);
  });

  els.btnNextLevel.addEventListener('click', () => {
    els.levelClearOverlay.classList.add('hidden');
    const nextLvl = Math.min(LEVELS.length, game.selectedLevel + 1);
    game.selectLevel(nextLvl);
    const unlockedKite = KITES.find((k) => k.unlockLevel === nextLvl);
    if (unlockedKite) game.selectKite(unlockedKite.id);
    renderSelectionUI();
    game.startLevel(nextLvl);
  });

  els.btnMenuWin.addEventListener('click', () => {
    els.levelClearOverlay.classList.add('hidden');
    game.mode = 'menu';
    renderSelectionUI();
    els.menuOverlay.classList.remove('hidden');
  });

  els.btnPlayAgain.addEventListener('click', () => {
    els.gameoverOverlay.classList.add('hidden');
    game.startLevel(game.selectedLevel);
  });

  els.btnChangeKite.addEventListener('click', () => {
    els.gameoverOverlay.classList.add('hidden');
    game.mode = 'menu';
    renderSelectionUI();
    els.menuOverlay.classList.remove('hidden');
  });

  els.btnPause.addEventListener('click', () => {
    if (game.mode === 'playing' || game.mode === 'paused') game.togglePause();
  });

  els.btnResume.addEventListener('click', () => {
    if (game.mode === 'paused') game.togglePause();
  });

  els.btnRestartPause.addEventListener('click', () => {
    els.pauseOverlay.classList.add('hidden');
    game.startLevel(game.selectedLevel);
  });

  els.btnMenuPause.addEventListener('click', () => {
    els.pauseOverlay.classList.add('hidden');
    game.mode = 'menu';
    renderSelectionUI();
    els.menuOverlay.classList.remove('hidden');
  });

  els.btnMute.addEventListener('click', () => {
    const muted = game.sound.toggleMute();
    els.btnMute.textContent = muted ? '🔇' : '🔊';
    els.btnMute.setAttribute('aria-label', muted ? 'Unmute audio' : 'Mute audio');
  });

  els.btnHelp.addEventListener('click', () => {
    if (game.mode === 'playing') {
      helpOpenedFromPlay = true;
      game.mode = 'paused';
    } else {
      helpOpenedFromPlay = false;
    }
    els.helpOverlay.classList.remove('hidden');
  });

  els.btnCloseHelp.addEventListener('click', () => {
    els.helpOverlay.classList.add('hidden');
    if (helpOpenedFromPlay) {
      game.mode = 'playing';
      game.lastTime = performance.now();
    }
  });

  const bindHoldButton = (btn, prop) => {
    const setDown = (e) => {
      e.preventDefault();
      game.sound.unlock();
      if (game.mode !== 'playing') return;
      game.input[prop] = true;
      btn.classList.add('active');
    };
    const setUp = (e) => {
      e.preventDefault();
      game.input[prop] = false;
      btn.classList.remove('active');
    };
    btn.addEventListener('pointerdown', setDown);
    btn.addEventListener('pointerup', setUp);
    btn.addEventListener('pointerleave', setUp);
    btn.addEventListener('pointercancel', setUp);
  };
  bindHoldButton(els.btnKheench, 'kheench');
  bindHoldButton(els.btnDheel, 'dheel');

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    game.input.pointerActive = true;
    game.input.pointerX = e.clientX - rect.left;
    game.input.pointerY = e.clientY - rect.top;
  });
  canvas.addEventListener('pointerdown', (e) => {
    game.sound.unlock();
    const rect = canvas.getBoundingClientRect();
    game.input.pointerActive = true;
    game.input.pointerX = e.clientX - rect.left;
    game.input.pointerY = e.clientY - rect.top;
    if (game.mode !== 'playing') return;
    if (e.pointerType === 'mouse') {
      if (e.button === 0) {
        game.input.kheench = true;
        els.btnKheench.classList.add('active');
      } else if (e.button === 2) {
        game.input.dheel = true;
        els.btnDheel.classList.add('active');
      }
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') {
      if (e.button === 0) {
        game.input.kheench = false;
        els.btnKheench.classList.remove('active');
      } else if (e.button === 2) {
        game.input.dheel = false;
        els.btnDheel.classList.remove('active');
      }
    }
  });

  function recomputeKeyAxes() {
    const k = game.input.keys;
    game.input.keyX = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
    game.input.keyY = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
    if (game.input.keyX !== 0 || game.input.keyY !== 0) game.input.pointerActive = false;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (!els.helpOverlay.classList.contains('hidden')) els.btnCloseHelp.click();
      else if (game.mode === 'playing' || game.mode === 'paused') game.togglePause();
      return;
    }
    if (e.code === 'KeyM') {
      els.btnMute.click();
      return;
    }
    if (game.mode !== 'playing') return;
    game.sound.unlock();
    if (e.code === 'Space') {
      e.preventDefault();
      game.input.kheench = true;
      els.btnKheench.classList.add('active');
      return;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      game.input.dheel = true;
      els.btnDheel.classList.add('active');
      return;
    }
    game.input.keys.add(e.code);
    recomputeKeyAxes();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      game.input.kheench = false;
      els.btnKheench.classList.remove('active');
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      game.input.dheel = false;
      els.btnDheel.classList.remove('active');
    } else {
      game.input.keys.delete(e.code);
      recomputeKeyAxes();
    }
  });

  game.startLoop();
}

window.onload = initApp;
