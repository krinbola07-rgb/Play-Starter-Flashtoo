(function () {
  window.initPsTouchPad = function initPsTouchPad(config) {
    const iframe = document.getElementById(config.iframeId || 'game-frame');
    const storageKey = config.storageKey || 'ps_pad_visible_' + (config.id || 'default');
    const bindings = Object.assign(
      {
        up: { key: 'ArrowUp', code: 'ArrowUp', keyCode: 38, which: 38 },
        down: { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40 },
        left: { key: 'ArrowLeft', code: 'ArrowLeft', keyCode: 37, which: 37 },
        right: { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, which: 39 },
        start: { key: 'Enter', code: 'Enter', keyCode: 13, which: 13 },
      },
      config.bindings || {}
    );

    const buttons = config.buttons || [
      { action: 'a', badge: 'A', label: 'Ação', slot: 'act-a' },
      { action: 'b', badge: 'B', label: 'Esp.', slot: 'act-b' },
    ];

    const toolbar = document.createElement('div');
    toolbar.id = 'pad-toolbar';
    toolbar.innerHTML =
      '<button id="toggle-pad" type="button" tabindex="-1" class="toolbar-btn is-active" aria-pressed="true" title="Mostrar ou ocultar o controle na tela">Controle: Visível</button>';
    document.body.appendChild(toolbar);

    const touchPad = document.createElement('div');
    touchPad.id = 'touch-pad';
    touchPad.setAttribute('role', 'region');
    touchPad.setAttribute('aria-label', 'Controle virtual de ' + (config.title || 'Jogo'));

    const buttonsHtml = buttons
      .map(
        (b) =>
          '<button type="button" tabindex="-1" class="act-btn ' +
          b.slot +
          '" data-action="' +
          b.action +
          '" aria-label="' +
          b.label +
          '"><strong>' +
          b.badge +
          '</strong><span>' +
          b.label +
          '</span></button>'
      )
      .join('');

    touchPad.innerHTML =
      '<div id="dpad-area" class="dpad-area" aria-label="Direcional">' +
      '<div class="dpad-ring"></div>' +
      '<div class="dp-btn dp-up" data-action="up">▲</div>' +
      '<div class="dp-btn dp-down" data-action="down">▼</div>' +
      '<div class="dp-btn dp-left" data-action="left">◀</div>' +
      '<div class="dp-btn dp-right" data-action="right">▶</div>' +
      '<div class="dp-center"></div>' +
      '</div>' +
      '<div class="center-area">' +
      '<button type="button" tabindex="-1" class="sys-btn" data-action="start" aria-label="Start">START</button>' +
      '</div>' +
      '<div class="action-area" aria-label="Botões de ação">' +
      buttonsHtml +
      '</div>';
    document.body.appendChild(touchPad);

    const toggleBtn = document.getElementById('toggle-pad');
    const dpadArea = document.getElementById('dpad-area');
    const heldActions = new Set();

    let padVisible = true;
    try {
      padVisible = localStorage.getItem(storageKey) !== '0';
    } catch {}

    function syncPadVisibility() {
      touchPad.classList.toggle('hidden', !padVisible);
      toggleBtn.classList.toggle('is-active', padVisible);
      toggleBtn.setAttribute('aria-pressed', String(padVisible));
      toggleBtn.textContent = padVisible ? 'Controle: Visível' : 'Mostrar Controle';
    }
    syncPadVisibility();

    function ensureGameFocused() {
      try {
        const win = iframe && iframe.contentWindow;
        if (!win) return null;
        const doc = win.document;
        win.focus();
        const canvas = doc.querySelector('canvas');
        if (canvas && typeof canvas.focus === 'function') {
          canvas.focus({ preventScroll: true });
        }
        return { win, doc, canvas };
      } catch {
        return null;
      }
    }

    function buildKeyEvent(type, spec) {
      const ev = new KeyboardEvent(type, {
        key: spec.key,
        code: spec.code,
        keyCode: spec.keyCode,
        which: spec.which || spec.keyCode,
        bubbles: true,
        cancelable: true,
        composed: true,
      });
      try {
        Object.defineProperty(ev, 'keyCode', { get: () => spec.keyCode });
        Object.defineProperty(ev, 'which', { get: () => spec.which || spec.keyCode });
        Object.defineProperty(ev, '__psTouch', { value: true });
      } catch {}
      return ev;
    }

    function dispatchKey(action, type) {
      const spec = bindings[action];
      if (!spec) return;
      const ctx = ensureGameFocused();
      const ev = buildKeyEvent(type, spec);
      if (ctx) {
        const target = ctx.canvas || ctx.doc || ctx.win;
        try {
          target.dispatchEvent(ev);
        } catch {}
        // Some ports attach listeners directly on document or window
        if (target !== ctx.win && spec.alsoWindow) {
          try {
            ctx.win.dispatchEvent(buildKeyEvent(type, spec));
          } catch {}
        }
        return;
      }
      try {
        document.dispatchEvent(ev);
      } catch {}
    }

    function setActionPressed(action, active) {
      if (!action || !bindings[action]) return;
      const isHeld = heldActions.has(action);
      if (active && !isHeld) {
        heldActions.add(action);
        document
          .querySelectorAll('[data-action="' + action + '"]')
          .forEach((el) => el.classList.add('pressed'));
        dispatchKey(action, 'keydown');
      } else if (!active && isHeld) {
        heldActions.delete(action);
        document
          .querySelectorAll('[data-action="' + action + '"]')
          .forEach((el) => el.classList.remove('pressed'));
        dispatchKey(action, 'keyup');
      }
    }

    function releaseAllActions() {
      for (const action of Array.from(heldActions)) {
        setActionPressed(action, false);
      }
    }

    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      padVisible = !padVisible;
      try {
        localStorage.setItem(storageKey, padVisible ? '1' : '0');
      } catch {}
      if (!padVisible) releaseAllActions();
      syncPadVisibility();
      ensureGameFocused();
    });

    if (iframe) {
      iframe.addEventListener('load', () => {
        setTimeout(() => {
          ensureGameFocused();
          if (typeof config.onFrameLoad === 'function') {
            try {
              config.onFrameLoad(iframe);
            } catch {}
          }
        }, 450);
      });
    }

    let dpadPointerId = null;
    const DPAD_DIRS = ['up', 'down', 'left', 'right'];

    function resolveDpad(clientX, clientY) {
      const r = dpadArea.getBoundingClientRect();
      if (!r.width || !r.height) return [];
      const nx = ((clientX - r.left) / r.width) * 2 - 1;
      const ny = ((clientY - r.top) / r.height) * 2 - 1;
      const deadzone = 0.24;
      if (Math.hypot(nx, ny) < deadzone) return [];
      const next = [];
      if (ny <= -deadzone) next.push('up');
      if (ny >= deadzone) next.push('down');
      if (nx <= -deadzone) next.push('left');
      if (nx >= deadzone) next.push('right');
      return next;
    }

    function applyDpad(dirs) {
      for (const d of DPAD_DIRS) {
        setActionPressed(d, dirs.includes(d));
      }
    }

    dpadArea.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dpadPointerId = e.pointerId;
      try {
        dpadArea.setPointerCapture(e.pointerId);
      } catch {}
      applyDpad(resolveDpad(e.clientX, e.clientY));
    });

    dpadArea.addEventListener('pointermove', (e) => {
      if (dpadPointerId !== e.pointerId) return;
      e.preventDefault();
      applyDpad(resolveDpad(e.clientX, e.clientY));
    });

    function endDpad(e) {
      if (dpadPointerId !== e.pointerId) return;
      dpadPointerId = null;
      applyDpad([]);
    }
    dpadArea.addEventListener('pointerup', endDpad);
    dpadArea.addEventListener('pointercancel', endDpad);
    dpadArea.addEventListener('lostpointercapture', () => {
      dpadPointerId = null;
      applyDpad([]);
    });

    const btnMap = new Map();
    touchPad.querySelectorAll('[data-action]').forEach((btn) => {
      const action = btn.getAttribute('data-action');
      if (DPAD_DIRS.includes(action)) return;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btnMap.set(e.pointerId, action);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch {}
        setActionPressed(action, true);
      });
      const release = (e) => {
        const bound = btnMap.get(e.pointerId);
        if (!bound) return;
        btnMap.delete(e.pointerId);
        setActionPressed(bound, false);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', () => {
        setActionPressed(action, false);
      });
    });

    // Forward keyboard/remote events sent from the parent shell
    window.addEventListener('message', (e) => {
      if (!e.data || e.data.type !== 'ps-remote-key') return;
      const specKey = e.data.key;
      const kc = e.data.keyCode;
      let action = null;
      if (specKey === 'ArrowUp' || kc === 38 || kc === 19) action = 'up';
      else if (specKey === 'ArrowDown' || kc === 40 || kc === 20) action = 'down';
      else if (specKey === 'ArrowLeft' || kc === 37 || kc === 21) action = 'left';
      else if (specKey === 'ArrowRight' || kc === 39 || kc === 22) action = 'right';
      else if (specKey === 'Enter' || kc === 13 || kc === 23) action = 'a';
      if (action && bindings[action]) {
        setActionPressed(action, e.data.phase === 'keydown');
      }
    });

    window.addEventListener('blur', releaseAllActions);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) releaseAllActions();
    });
  };
})();
