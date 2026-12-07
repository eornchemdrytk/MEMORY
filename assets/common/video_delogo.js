(() => {
  'use strict';

  /**
   * 실시간 무손실·무크롭 영상 우하단 워터마크(AI 별표) 제거 오버레이
   * - <video data-delogo="cx,cy,wFrac,hFrac"> 속성이 붙은 비디오에 자동 적용
   * - 비디오 원본 프레임을 잘라내지 않고, 워터마크 주변 상·하·좌·우 픽셀을
   *   부드러운 다이아몬드 페더 마스크로 실시간 블렌딩하여 자연스럽게 지움
   */
  function attachVideoDelogo(video) {
    if (!video || video.__delogoAttached) return;
    const raw = (video.getAttribute('data-delogo') || '0.907,0.834,0.068,0.118').split(',').map(Number);
    const fx = Number.isFinite(raw[0]) ? raw[0] : 0.907;
    const fy = Number.isFinite(raw[1]) ? raw[1] : 0.834;
    const fw = Number.isFinite(raw[2]) ? raw[2] : 0.068;
    const fh = Number.isFinite(raw[3]) ? raw[3] : 0.118;

    const parent = video.parentElement;
    if (!parent) return;
    video.__delogoAttached = true;

    const overlay = document.createElement('canvas');
    overlay.className = 'video-delogo-patch';
    overlay.width = 96;
    overlay.height = 96;
    overlay.style.cssText = [
      'position:absolute',
      'pointer-events:none',
      'z-index:2',
      'display:none'
    ].join(';');
    parent.appendChild(overlay);

    const ctx = overlay.getContext('2d');
    const work = document.createElement('canvas');
    work.width = 96;
    work.height = 96;
    const wctx = work.getContext('2d');

    // 부드러운 원형/다이아몬드 페더 마스크 사전 생성
    const maskC = document.createElement('canvas');
    maskC.width = 96;
    maskC.height = 96;
    const mctx = maskC.getContext('2d');
    const rg = mctx.createRadialGradient(48, 48, 12, 48, 48, 46);
    rg.addColorStop(0.0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.58, 'rgba(255,255,255,0.96)');
    rg.addColorStop(0.84, 'rgba(255,255,255,0.45)');
    rg.addColorStop(1.0, 'rgba(255,255,255,0)');
    mctx.fillStyle = rg;
    mctx.fillRect(0, 0, 96, 96);

    let rafId = null;

    function syncAndDraw() {
      if (video.ended || video.paused || video.readyState < 2) {
        if (video.ended) overlay.style.display = 'none';
        rafId = null;
        return;
      }

      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const rect = video.getBoundingClientRect();
      const pRect = parent.getBoundingClientRect();

      if (vw > 0 && vh > 0 && rect.width > 10 && rect.height > 10) {
        // object-fit: cover 좌표 매핑 계산
        const scale = Math.max(rect.width / vw, rect.height / vh);
        const drawW = vw * scale;
        const drawH = vh * scale;
        const offX = (rect.left - pRect.left) + (rect.width - drawW) * 0.5;
        const offY = (rect.top - pRect.top) + (rect.height - drawH) * 0.5;

        const srcW = vw * fw;
        const srcH = vh * fh;
        const srcX = vw * fx - srcW * 0.5;
        const srcY = vh * fy - srcH * 0.5;

        const cssX = offX + srcX * scale;
        const cssY = offY + srcY * scale;
        const cssW = srcW * scale;
        const cssH = srcH * scale;

        overlay.style.left = `${cssX.toFixed(1)}px`;
        overlay.style.top = `${cssY.toFixed(1)}px`;
        overlay.style.width = `${cssW.toFixed(1)}px`;
        overlay.style.height = `${cssH.toFixed(1)}px`;
        overlay.style.display = 'block';

        // 워터마크 바깥 상·하·좌·우 인접 픽셀 4방향 샘플을 부드럽게 합성 (delogo)
        const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
        const sxL = clamp(srcX - srcW * 0.92, 0, vw - srcW);
        const sxR = clamp(srcX + srcW * 0.92, 0, vw - srcW);
        const syT = clamp(srcY - srcH * 0.92, 0, vh - srcH);
        const syB = clamp(srcY + srcH * 0.92, 0, vh - srcH);
        const syM = clamp(srcY, 0, vh - srcH);
        const sxM = clamp(srcX, 0, vw - srcW);

        try {
          wctx.clearRect(0, 0, 96, 96);
          wctx.globalAlpha = 1.0;
          wctx.drawImage(video, sxL, syM, srcW, srcH, 0, 0, 96, 96);
          wctx.globalAlpha = 0.50;
          wctx.drawImage(video, sxM, syT, srcW, srcH, 0, 0, 96, 96);
          wctx.globalAlpha = 0.35;
          wctx.drawImage(video, sxR, syM, srcW, srcH, 0, 0, 96, 96);
          wctx.globalAlpha = 0.30;
          wctx.drawImage(video, sxM, syB, srcW, srcH, 0, 0, 96, 96);
          wctx.globalAlpha = 1.0;

          ctx.clearRect(0, 0, 96, 96);
          ctx.globalCompositeOperation = 'source-over';
          try { ctx.filter = 'blur(2.5px)'; } catch (_) {}
          ctx.drawImage(work, 0, 0);
          ctx.filter = 'none';
          ctx.globalCompositeOperation = 'destination-in';
          ctx.drawImage(maskC, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
        } catch (_) {}
      }

      rafId = requestAnimationFrame(syncAndDraw);
    }

    function startLoop() {
      if (!rafId) rafId = requestAnimationFrame(syncAndDraw);
    }

    video.addEventListener('play', startLoop);
    video.addEventListener('playing', startLoop);
    video.addEventListener('loadeddata', startLoop);
    video.addEventListener('ended', () => {
      overlay.style.display = 'none';
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    });
    if (!video.paused && !video.ended && video.readyState >= 2) startLoop();
  }

  function initAll() {
    document.querySelectorAll('video[data-delogo]').forEach(attachVideoDelogo);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
