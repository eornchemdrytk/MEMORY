(() => {
  'use strict';

  const VORTEX_ARRIVAL_KEY = 'memoryRoom_vortex_arrival';

  // 도착한 챕터에서 하얀 빛이 서서히 걷히며 나타나는 연결 연출
  function playArrivalFadeIfNeeded() {
    let fromVortex = false;
    try {
      if (sessionStorage.getItem(VORTEX_ARRIVAL_KEY) === '1') {
        fromVortex = true;
        sessionStorage.removeItem(VORTEX_ARRIVAL_KEY);
      }
    } catch (_) {}
    if (!fromVortex) return;

    const veil = document.createElement('div');
    veil.id = 'mr-vortex-arrival-veil';
    veil.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:99998',
      'background:#fffdf6', 'opacity:1', 'pointer-events:none',
      'transition:opacity 0.95s cubic-bezier(.22,.61,.36,1)'
    ].join(';');
    document.body.appendChild(veil);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        veil.style.opacity = '0';
        setTimeout(() => veil.remove(), 1050);
      });
    });
  }

  // 프롤로그 S09와 동일한 소용돌이 빨려들어감 효과음 (Web Audio 합성)
  function playVortexSwell(durationSec = 2.45) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;

      // 1) 소용돌이 바람/파편 노이즈 스웰
      const bufSize = Math.floor(ctx.sampleRate * durationSec);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.06) * 1.4;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, now);
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.exponentialRampToValueAtTime(1850, now + durationSec * 0.85);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.01, now);
      nGain.gain.exponentialRampToValueAtTime(0.28, now + durationSec * 0.78);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + durationSec);

      // 2) 공명 상승 톤 (공간이 찢어지며 빨려들어가는 긴장감)
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + durationSec * 0.82);

      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(0.001, now);
      oGain.gain.exponentialRampToValueAtTime(0.11, now + durationSec * 0.65);
      oGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);

      // 3) 화이트아웃 직전 맑은 빛 화음
      const flashAt = now + durationSec * 0.72;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const ch = ctx.createOscillator();
        const cg = ctx.createGain();
        ch.type = 'sine';
        ch.frequency.setValueAtTime(freq, flashAt + idx * 0.035);
        cg.gain.setValueAtTime(0.001, flashAt + idx * 0.035);
        cg.gain.exponentialRampToValueAtTime(0.055, flashAt + idx * 0.035 + 0.06);
        cg.gain.exponentialRampToValueAtTime(0.001, flashAt + 0.72);
        ch.connect(cg);
        cg.connect(ctx.destination);
        ch.start(flashAt + idx * 0.035);
        ch.stop(flashAt + 0.75);
      });
    } catch (_) {}
  }

  let isRunning = false;

  function go(targetUrl, options = {}) {
    if (!targetUrl || isRunning) return;
    isRunning = true;

    if (options.clearKey) {
      try { localStorage.setItem(options.clearKey, 'true'); } catch (_) {}
    }
    try { sessionStorage.setItem(VORTEX_ARRIVAL_KEY, '1'); } catch (_) {}

    const durationMs = Math.max(1600, Number(options.durationMs) || 2450);

    // 전체 화면 소용돌이·파편 오버레이 생성
    const wrap = document.createElement('div');
    wrap.id = 'mr-vortex-overlay';
    wrap.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:99999',
      'pointer-events:auto', 'overflow:hidden',
      'background:rgba(12, 8, 5, 0.05)'
    ].join(';');

    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    wrap.appendChild(canvas);

    const flash = document.createElement('div');
    flash.style.cssText = [
      'position:absolute', 'inset:0', 'background:#ffffff',
      'opacity:0', 'pointer-events:none',
      'transition:opacity 0.55s ease-in'
    ].join(';');
    wrap.appendChild(flash);

    document.body.appendChild(wrap);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = Math.max(640, Math.round(W * dpr));
    canvas.height = Math.max(360, Math.round(H * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = W / 2;
    const cy = H / 2;
    const maxR = Math.hypot(cx, cy) * 1.15;

    // 프롤로그 S09 파편 팔레트 + 기억 조각(다각형/종이 파편)
    const palette = ['#d9c29c', '#b38b59', '#7d5a37', '#f5e8cc', '#ffcf70', '#5e4026', '#fff2cc'];
    const shards = [];
    for (let i = 0; i < 120; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * maxR;
      const sides = Math.random() < 0.45 ? 4 : 3;
      const size = 10 + Math.random() * 28;
      const aspect = 0.55 + Math.random() * 0.65;
      shards.push({
        angle,
        dist,
        speed: 1.8 + Math.random() * 3.8,
        size,
        aspect,
        sides,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.24,
        color: palette[i % palette.length],
        edgeAlpha: 0.4 + Math.random() * 0.6
      });
    }

    // 빛 소용돌이 리본 스트림
    const ribbons = Array.from({ length: 14 }, (_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      radius: maxR * (0.45 + (i % 4) * 0.16),
      width: 1.5 + (i % 3) * 1.2,
      speed: 0.045 + (i % 5) * 0.012
    }));

    // 기존 화면 흔들림 대상 (게임 스테이지/바디)
    const shakeTarget =
      document.getElementById('stage-wrap') ||
      document.getElementById('game-stage') ||
      document.getElementById('game-shell') ||
      document.getElementById('viewport') ||
      document.body;
    const origTransform = shakeTarget ? shakeTarget.style.transform : '';

    playVortexSwell(durationMs / 1000);

    const startTime = performance.now();
    let flashTriggered = false;

    function frame(now) {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const easeIn = progress * progress;

      // 점차 강해지는 공간 진동 + 화면이 중앙으로 빨려드는 미세 축소/회전
      if (shakeTarget && shakeTarget !== document.body) {
        const amp = progress * 14;
        const sx = (Math.random() - 0.5) * amp;
        const sy = (Math.random() - 0.5) * amp;
        const sc = 1 - easeIn * 0.14;
        const rot = easeIn * (progress * 4.5);
        shakeTarget.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      } else {
        const amp = progress * 12;
        const sx = (Math.random() - 0.5) * amp;
        const sy = (Math.random() - 0.5) * amp;
        canvas.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      }

      ctx.clearRect(0, 0, W, H);

      // 1) 중앙 황금빛 소용돌이 방사형 그라데이션 (프롤로그 S09 계승)
      const bgGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR);
      bgGlow.addColorStop(0, `rgba(255, 244, 204, ${(0.28 + progress * 0.72).toFixed(2)})`);
      bgGlow.addColorStop(0.42, `rgba(255, 188, 86, ${(0.20 + progress * 0.58).toFixed(2)})`);
      bgGlow.addColorStop(0.82, `rgba(42, 24, 12, ${(0.35 + progress * 0.48).toFixed(2)})`);
      bgGlow.addColorStop(1, `rgba(14, 9, 6, ${(0.55 + progress * 0.40).toFixed(2)})`);
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, W, H);

      // 2) 소용돌이 빛줄기 (빨려들어가는 나선 아크)
      ctx.save();
      ctx.translate(cx, cy);
      ribbons.forEach((rb) => {
        rb.angle += rb.speed + progress * 0.12;
        const r = Math.max(18, rb.radius * (1 - easeIn * 0.82));
        ctx.strokeStyle = `rgba(255, 232, 165, ${(0.18 + progress * 0.45).toFixed(2)})`;
        ctx.lineWidth = rb.width * (1 + progress * 0.8);
        ctx.beginPath();
        ctx.arc(0, 0, r, rb.angle, rb.angle + 0.85 + progress * 0.7);
        ctx.stroke();
      });
      ctx.restore();

      // 3) 부서지며 중앙으로 휘말려 들어가는 파편들
      shards.forEach((s) => {
        s.angle += 0.032 + progress * 0.155;
        s.dist = Math.max(0, s.dist - s.speed * (1.2 + progress * 5.4));
        s.rot += s.vrot * (1 + progress * 1.4);
        if (s.dist < 18) {
          s.dist = maxR * (0.72 + Math.random() * 0.35);
          s.angle = Math.random() * Math.PI * 2;
        }
        const scaleShrink = Math.max(0.22, Math.min(1.15, s.dist / (maxR * 0.45)));
        const x = cx + Math.cos(s.angle) * s.dist;
        const y = cy + Math.sin(s.angle) * s.dist;
        const sw = s.size * scaleShrink;
        const sh = sw * s.aspect;

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.min(1, (0.45 + progress * 0.55) * s.edgeAlpha);
        ctx.fillStyle = s.color;
        if (s.sides === 3) {
          ctx.beginPath();
          ctx.moveTo(0, -sh * 0.75);
          ctx.lineTo(sw * 0.65, sh * 0.55);
          ctx.lineTo(-sw * 0.58, sh * 0.42);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-sw / 2, -sh / 2, sw, sh);
        }
        ctx.strokeStyle = 'rgba(255, 245, 214, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      });

      // 4) 중심 빛 코어 팽창
      const coreR = 24 + easeIn * Math.max(W, H) * 0.42;
      const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR);
      core.addColorStop(0, `rgba(255, 255, 245, ${(0.55 + progress * 0.45).toFixed(2)})`);
      core.addColorStop(0.55, `rgba(255, 232, 165, ${(0.25 + progress * 0.55).toFixed(2)})`);
      core.addColorStop(1, 'rgba(255, 210, 110, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // 5) 74% 시점에 백색 섬광 화이트아웃 시작
      if (!flashTriggered && progress >= 0.74) {
        flashTriggered = true;
        flash.style.opacity = '1';
      }

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        if (shakeTarget) shakeTarget.style.transform = origTransform;
        window.location.href = targetUrl;
      }
    }

    requestAnimationFrame(frame);
  }

  // 다음 챕터 링크(#btn-next-chapter, [data-vortex-next]) 클릭 자동 가로채기
  function bindNextChapterLinks() {
    document.addEventListener('click', (e) => {
      const link = e.target && e.target.closest
        ? e.target.closest('a#btn-next-chapter, [data-vortex-next]')
        : null;
      if (!link) return;
      const href = link.getAttribute('href') || link.getAttribute('data-vortex-href');
      if (!href || !/ep[1-7]_/.test(href)) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const clearKey = link.getAttribute('data-clear-key') || '';
      go(href, clearKey ? { clearKey } : {});
    }, true);
  }

  window.ChapterTransition = { go };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      playArrivalFadeIfNeeded();
      bindNextChapterLinks();
    });
  } else {
    playArrivalFadeIfNeeded();
    bindNextChapterLinks();
  }
})();
