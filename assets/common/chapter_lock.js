/* 《기억의 방》 챕터 순차 잠금 가드 (직접 URL 접근 차단) */
(function () {
  'use strict';

  const ORDER = [
    { file: 'ep1_prologue.html',      code: 'PROLOGUE',   title: '사라지는 사진들',               key: 'memoryRoom_prol_cleared' },
    { file: 'ep2_chapter1_1945.html', code: 'CHAPTER 01', title: '잃어버렸던 빛이 돌아온 날',     key: 'memoryRoom_ch1_cleared' },
    { file: 'ep3_chapter2_1950.html', code: 'CHAPTER 02', title: '헤어짐 속에서도 놓지 않은 손', key: 'memoryRoom_ch2_cleared' },
    { file: 'ep4_chapter3_1970.html', code: 'CHAPTER 03', title: '작은 손으로 써 내려간 내일',   key: 'memoryRoom_ch3_cleared' },
    { file: 'ep5_chapter4_1987.html', code: 'CHAPTER 04', title: '우리가 지켜낸 약속',           key: 'memoryRoom_ch4_cleared' },
    { file: 'ep6_chapter5_1998.html', code: 'CHAPTER 05', title: '함께 건넌 겨울',               key: 'memoryRoom_ch5_cleared' },
    { file: 'ep7_epilogue.html',      code: 'EPILOGUE',   title: '사라지지 않는 이름',           key: 'memoryRoom_epilogue_cleared' }
  ];

  function isCleared(key) {
    try { return localStorage.getItem(key) === 'true'; } catch (_) { return false; }
  }

  const pathname = (window.location.pathname || '').replace(/\\/g, '/');
  const currentFile = pathname.split('/').pop().toLowerCase();
  const curIdx = ORDER.findIndex(item => item.file === currentFile);
  if (curIdx <= 0) return; // index.html 또는 EP1(프롤로그)은 항상 열림

  // 이전 챕터 중 아직 완료하지 않은 첫 번째 챕터 찾기
  let firstMissing = null;
  for (let i = 0; i < curIdx; i++) {
    if (!isCleared(ORDER[i].key)) {
      firstMissing = ORDER[i];
      break;
    }
  }
  if (!firstMissing) return; // 모든 이전 챕터 완료 -> 정상 진입 허용

  const prevChapter = ORDER[curIdx - 1];

  function mountLockOverlay() {
    if (document.getElementById('chapter-lock-guard')) return;

    const overlay = document.createElement('div');
    overlay.id = 'chapter-lock-guard';
    overlay.style.cssText = [
      'position:fixed', 'inset:0', 'z-index:2147483647',
      'display:flex', 'align-items:center', 'justify-content:center',
      'padding:24px',
      'background:radial-gradient(circle at 50% 35%, rgba(38,26,16,0.96), rgba(9,7,5,0.99))',
      'backdrop-filter:blur(10px)',
      'color:#fdf5e6',
      'font-family:"Pretendard","Noto Sans KR","Malgun Gothic",sans-serif',
      'text-align:center'
    ].join(';');

    overlay.innerHTML = `
      <div style="max-width:460px;width:100%;background:rgba(26,19,13,0.92);border:1.5px solid rgba(245,201,107,0.48);border-radius:20px;padding:32px 26px;box-shadow:0 24px 64px rgba(0,0,0,0.85);">
        <div style="font-size:44px;margin-bottom:10px;">🔒</div>
        <div style="font-size:11px;letter-spacing:0.28em;color:#f5c96b;font-weight:700;margin-bottom:8px;">LOCKED MEMORY</div>
        <h2 style="font-family:'Noto Serif KR','Batang',serif;font-size:22px;font-weight:700;margin:0 0 12px;color:#fff7e6;">
          아직 열리지 않은 기억입니다
        </h2>
        <p style="font-size:14px;line-height:1.65;color:#d6c5ad;margin:0 0 24px;word-break:keep-all;">
          <strong style="color:#ffe4a3;">${prevChapter.code} · ${prevChapter.title}</strong>을(를) 먼저 완료해야 이 챕터의 기억을 열 수 있습니다.
        </p>
        <div style="display:flex;flex-direction:column;gap:10px;align-items:center;">
          <a href="./${firstMissing.file}" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:13px 20px;border-radius:999px;background:linear-gradient(135deg,#f5b954,#e5932e);color:#231507;font-size:14px;font-weight:800;text-decoration:none;border:1px solid rgba(255,244,214,0.7);">
            🏮 ${firstMissing.code} 플레이하러 가기
          </a>
          <a href="./index.html" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:11px 20px;border-radius:999px;background:rgba(42,30,20,0.85);color:#f5dfb0;font-size:13px;font-weight:700;text-decoration:none;border:1px solid rgba(235,190,110,0.35);">
            🏠 전체 챕터 목록으로 돌아가기
          </a>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  if (document.body) mountLockOverlay();
  else document.addEventListener('DOMContentLoaded', mountLockOverlay);
})();
