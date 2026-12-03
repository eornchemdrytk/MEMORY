/* 《기억의 방》 공용 BGM 크로스페이드 오디오 매니저 (BGM-00.m4a ~ BGM-15.m4a) */
(function () {
  'use strict';

  const STORAGE_MUTE = 'memoryRoom_bgm_muted';
  const STORAGE_VOL = 'memoryRoom_bgm_vol';

  const BgmManager = {
    basePath: null,
    currentId: null,
    currentAudio: null,
    pendingId: null,
    pausedForVideo: false,
    muted: false,
    volume: 0.45,
    fadeHandles: new Map(),
    uiMounted: false,
    btnEl: null,

    detectBasePath() {
      if (this.basePath) return this.basePath;
      this.basePath = './assets/common/bgm/';
      return this.basePath;
    },

    init(customBasePath) {
      if (customBasePath) this.basePath = customBasePath;
      else this.detectBasePath();

      try {
        this.muted = localStorage.getItem(STORAGE_MUTE) === 'true';
        const v = parseFloat(localStorage.getItem(STORAGE_VOL));
        if (!isNaN(v) && v >= 0.05 && v <= 1) this.volume = v;
      } catch (_) {}

      this.mountUI();

      // 브라우저 자동재생 정책 해제용 첫 제스처 리스너
      const unlock = () => {
        if (this.pendingId && !this.pausedForVideo) {
          const id = this.pendingId;
          this.pendingId = null;
          this.play(id, { fadeMs: 900 });
        } else if (this.currentAudio && this.currentAudio.paused && !this.pausedForVideo && !this.muted) {
          this.currentAudio.play().catch(() => {});
        }
      };
      ['pointerdown', 'click', 'keydown'].forEach(ev => {
        window.addEventListener(ev, unlock, { passive: true });
      });

      // 동영상(<video>) 재생 시 자동으로 BGM 페이드아웃 (영상 사운드와 겹침 방지)
      document.addEventListener('play', (e) => {
        if (e.target && e.target.tagName === 'VIDEO') {
          this.pauseForVideo(500);
        }
      }, true);
    },

    mountUI() {
      if (this.uiMounted) return;
      const mount = () => {
        if (this.uiMounted) return;
        this.uiMounted = true;

        const style = document.createElement('style');
        style.textContent = `
          #bgm-floating-ctrl {
            position: fixed; right: 14px; bottom: 14px; z-index: 95;
            display: inline-flex; align-items: center; gap: 5px;
            background: rgba(14, 18, 28, 0.78);
            border: 1.5px solid rgba(245, 201, 107, 0.55);
            border-radius: 999px;
            padding: 5px 11px;
            color: #ffe9b3;
            font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
            font-size: 12px; font-weight: 700;
            backdrop-filter: blur(6px);
            box-shadow: 0 4px 14px rgba(0,0,0,0.45);
            cursor: pointer; user-select: none;
            opacity: 0.86;
            transition: opacity 0.2s ease, transform 0.14s ease, border-color 0.2s ease;
          }
          #bgm-floating-ctrl:hover { opacity: 1; border-color: #ffe59e; }
          #bgm-floating-ctrl:active { transform: scale(0.95); }
          #bgm-floating-ctrl.muted { opacity: 0.62; color: #b7c2d0; border-color: rgba(180, 195, 215, 0.4); }
        `;
        document.head.appendChild(style);

        const btn = document.createElement('button');
        btn.id = 'bgm-floating-ctrl';
        btn.type = 'button';
        btn.title = '배경음악 켜기/끄기';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.toggleMute();
        });
        document.body.appendChild(btn);
        this.btnEl = btn;
        this.updateUI();
      };

      if (document.body) mount();
      else document.addEventListener('DOMContentLoaded', mount);
    },

    updateUI() {
      if (!this.btnEl) return;
      this.btnEl.classList.toggle('muted', this.muted);
      this.btnEl.textContent = this.muted ? '🔇 BGM 꺼짐' : '🔊 BGM';
    },

    fadeAudio(audio, targetVol, durationMs, onDone) {
      if (!audio) { if (onDone) onDone(); return; }
      const prev = this.fadeHandles.get(audio);
      if (prev) cancelAnimationFrame(prev);

      const startVol = audio.volume;
      const startTime = performance.now();
      const dur = Math.max(60, durationMs);

      const step = (now) => {
        const t = Math.min(1, (now - startTime) / dur);
        const ease = t * t * (3 - 2 * t);
        audio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * ease));
        if (t < 1) {
          this.fadeHandles.set(audio, requestAnimationFrame(step));
        } else {
          this.fadeHandles.delete(audio);
          if (onDone) onDone();
        }
      };
      this.fadeHandles.set(audio, requestAnimationFrame(step));
    },

    play(trackId, opts = {}) {
      if (!trackId) return;
      if (!this.basePath) this.init();
      this.pausedForVideo = false;

      const fadeMs = opts.fadeMs !== undefined ? opts.fadeMs : 1300;
      const loop = opts.loop !== undefined ? opts.loop : true;
      const volScale = opts.volScale !== undefined ? opts.volScale : 1;

      if (this.currentId === trackId && this.currentAudio) {
        if (!this.muted && this.currentAudio.paused) {
          this.currentAudio.play().then(() => {
            this.fadeAudio(this.currentAudio, this.volume * volScale, fadeMs);
          }).catch(() => { this.pendingId = trackId; });
        }
        return;
      }

      const oldAudio = this.currentAudio;
      if (oldAudio) {
        this.fadeAudio(oldAudio, 0, Math.min(fadeMs, 1100), () => {
          try { oldAudio.pause(); oldAudio.src = ''; } catch (_) {}
        });
      }

      const fileKey = String(trackId).toLowerCase().replace(/-/g, '_');
      const audio = new Audio(this.detectBasePath() + fileKey + '.m4a');
      audio.loop = loop;
      audio.preload = 'auto';
      audio.volume = 0;

      this.currentId = trackId;
      this.currentAudio = audio;
      this.pendingId = null;

      if (this.muted) return;

      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (this.currentAudio === audio && !this.muted && !this.pausedForVideo) {
            this.fadeAudio(audio, this.volume * volScale, fadeMs);
          }
        }).catch(() => {
          this.pendingId = trackId;
        });
      }
    },

    pauseForVideo(fadeMs = 550) {
      this.pausedForVideo = true;
      if (this.currentAudio && !this.currentAudio.paused) {
        const a = this.currentAudio;
        this.fadeAudio(a, 0, fadeMs, () => {
          try { a.pause(); } catch (_) {}
        });
      }
    },

    resumeAfterVideo(nextTrackId, fadeMs = 1100) {
      this.pausedForVideo = false;
      if (nextTrackId) {
        this.play(nextTrackId, { fadeMs });
      } else if (this.currentAudio && !this.muted) {
        this.currentAudio.play().then(() => {
          this.fadeAudio(this.currentAudio, this.volume, fadeMs);
        }).catch(() => {});
      }
    },

    toggleMute() {
      this.muted = !this.muted;
      try { localStorage.setItem(STORAGE_MUTE, String(this.muted)); } catch (_) {}
      this.updateUI();

      if (this.muted) {
        if (this.currentAudio) {
          const a = this.currentAudio;
          this.fadeAudio(a, 0, 300, () => { try { a.pause(); } catch (_) {} });
        }
      } else if (!this.pausedForVideo) {
        const targetId = this.currentId || this.pendingId;
        if (this.currentAudio && this.currentId) {
          this.currentAudio.play().then(() => {
            this.fadeAudio(this.currentAudio, this.volume, 500);
          }).catch(() => { this.pendingId = targetId; });
        } else if (targetId) {
          this.play(targetId, { fadeMs: 600 });
        }
      }
    }
  };

  window.BgmManager = BgmManager;
  BgmManager.init();
})();
