/**
 * POE2 Nexus Trade - Cyber-Obsidian Sci-Fi Shadow DOM HUD & Command Drawer (v1.1.2)
 * Fixes:
 *  - Tablet / Waystone / Jewel dedicated pools & subclass tabs
 *  - Context-aware smart sort options + 2 checkboxes (excludeSockets / normalizeQ20)
 *  - Zero input flash in Favorites/Sync tab (CSS -webkit-text-security instead of type="password")
 */
(() => {
  'use strict';

  function isExtAlive() {
    try { return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id); } catch (_) { return false; }
  }
  const CACHED_EXT_VER = (() => { try { return chrome.runtime.getManifest().version; } catch (_) { return '1.3.1'; } })();
  const CACHED_EXT_ID = (() => { try { return chrome.runtime.id || ''; } catch (_) { return ''; } })();
  const CACHED_REWARD_QR = (() => { try { return chrome.runtime.getURL('icons/wechat-reward-code.png'); } catch (_) { return ''; } })();

  const HOST_ID = 'poe2-nexus-hud-host';
  const PAGE_STYLE_ID = 'poe2-nexus-page-style';

  const SHADOW_CSS = `
    :host {
      all: initial;
      position: fixed;
      z-index: 2147483000;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      color: #e2e8f0;
      --bg-glass: rgba(9, 13, 22, 0.92);
      --bg-card: rgba(17, 24, 39, 0.86);
      --bg-input: rgba(6, 10, 18, 0.92);
      --cyan: #00f0ff;
      --indigo: #6366f1;
      --gold: #f59e0b;
      --emerald: #10b981;
      --rose: #f43f5e;
      --border: rgba(0, 240, 255, 0.24);
      --border-dim: rgba(148, 163, 184, 0.16);
      --mono: "JetBrains Mono", "Fira Code", ui-monospace, SFMono-Regular, Menlo, monospace;
    }

    * { box-sizing: border-box; }

    .dock {
      position: fixed;
      top: 76px;
      right: 18px;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      background: var(--bg-glass);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1px solid var(--border);
      border-radius: 12px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.65), 0 0 18px rgba(0, 240, 255, 0.12);
      contain: layout style;
      user-select: none;
    }

    .dock-brand {
      display: flex;
      align-items: center;
      gap: 6px;
      cursor: grab;
      padding-right: 6px;
      border-right: 1px solid var(--border-dim);
    }
    .dock-brand:active { cursor: grabbing; }
    .pulse-dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: var(--cyan);
      box-shadow: 0 0 10px var(--cyan);
      animation: pulse 2.2s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.85); }
    }
    .brand-title {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      background: linear-gradient(90deg, #00f0ff, #818cf8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .lang-pill {
      display: inline-flex;
      background: rgba(255,255,255,0.04);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      overflow: hidden;
    }
    .lang-pill button {
      border: none;
      background: transparent;
      color: #94a3b8;
      font-size: 11px;
      font-weight: 600;
      padding: 4px 7px;
      cursor: pointer;
    }
    .lang-pill button.active {
      background: rgba(0, 240, 255, 0.18);
      color: var(--cyan);
    }

    .dock-select {
      background: var(--bg-input);
      color: #e2e8f0;
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      font-size: 11px;
      padding: 4px 8px;
      outline: none;
      cursor: pointer;
    }
    .dock-select:focus { border-color: var(--cyan); }

    .dock-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: rgba(99, 102, 241, 0.16);
      border: 1px solid rgba(99, 102, 241, 0.45);
      color: #e0e7ff;
      font-size: 11px;
      font-weight: 600;
      padding: 5px 10px;
      border-radius: 8px;
      cursor: pointer;
    }
    .dock-btn:hover {
      background: rgba(0, 240, 255, 0.22);
      border-color: var(--cyan);
      color: #fff;
    }
    .dock-btn.warn {
      background: rgba(245, 158, 11, 0.14);
      border-color: rgba(245, 158, 11, 0.45);
      color: #fcd34d;
    }
    .badge-num {
      font-family: var(--mono);
      background: rgba(0, 240, 255, 0.2);
      color: var(--cyan);
      padding: 1px 5px;
      border-radius: 99px;
      font-size: 10px;
    }

    .drawer {
      position: fixed;
      top: 124px;
      right: 18px;
      width: 500px;
      max-width: calc(100vw - 36px);
      height: calc(100vh - 144px);
      max-height: 800px;
      background: var(--bg-glass);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.78), 0 0 24px rgba(0, 240, 255, 0.1);
      display: none;
      flex-direction: column;
      overflow: hidden;
      contain: layout style paint;
    }
    .drawer.open { display: flex; }

    .drawer-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border-dim);
      background: linear-gradient(90deg, rgba(0,240,255,0.08), rgba(99,102,241,0.08));
      cursor: grab;
      user-select: none;
    }
    .drawer-header:active { cursor: grabbing; }
    .drawer-title { font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #f8fafc; }
    .close-btn {
      background: transparent;
      border: 1px solid var(--border-dim);
      color: #94a3b8;
      width: 24px; height: 24px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 14px;
      line-height: 1;
    }
    .close-btn:hover { color: #fff; border-color: var(--cyan); }

    .tabs {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      border-bottom: 1px solid var(--border-dim);
      background: rgba(0,0,0,0.25);
    }
    .tab-btn {
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      color: #94a3b8;
      font-size: 11px;
      font-weight: 600;
      padding: 9px 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
    }
    .tab-btn:hover { color: #e2e8f0; }
    .tab-btn.active {
      color: var(--cyan);
      border-bottom-color: var(--cyan);
      background: rgba(0, 240, 255, 0.07);
    }

    .drawer-body {
      flex: 1;
      overflow-y: auto;
      padding: 12px 14px;
      scrollbar-width: thin;
      scrollbar-color: rgba(0, 240, 255, 0.3) transparent;
    }

    .section-card {
      background: var(--bg-card);
      border: 1px solid var(--border-dim);
      border-radius: 10px;
      padding: 10px 12px;
      margin-bottom: 10px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: var(--cyan);
      margin-bottom: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }

    .eq-group-lbl { font-size: 10px; color: #94a3b8; margin: 6px 0 4px; font-weight: 600; }
    .eq-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
    .eq-chip {
      background: rgba(255, 255, 255, 0.035);
      border: 1px solid var(--border-dim);
      border-radius: 7px;
      padding: 5px 4px;
      color: #cbd5e1;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .eq-chip:hover { border-color: rgba(0, 240, 255, 0.55); color: #fff; background: rgba(0, 240, 255, 0.09); }
    .eq-chip.active {
      background: linear-gradient(135deg, rgba(0, 240, 255, 0.22), rgba(99, 102, 241, 0.25));
      border-color: var(--cyan);
      color: #fff;
      font-weight: 700;
    }

    .sect-bar { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
    .sect-pill {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border-dim);
      color: #94a3b8;
      border-radius: 99px;
      padding: 3px 9px;
      font-size: 11px;
      cursor: pointer;
    }
    .sect-pill:hover { border-color: var(--cyan); color: #e2e8f0; }
    .sect-pill.active {
      background: rgba(0, 240, 255, 0.18);
      border-color: var(--cyan);
      color: var(--cyan);
      font-weight: 700;
    }

    .chk-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 8px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      font-size: 12px;
      color: #e2e8f0;
      cursor: pointer;
      user-select: none;
    }
    .chk-row:hover { border-color: rgba(0, 240, 255, 0.45); }
    .chk-row input[type="checkbox"] {
      accent-color: #00f0ff;
      width: 14px;
      height: 14px;
      margin: 0;
      cursor: pointer;
    }

    .row-flex { display: flex; gap: 6px; align-items: center; }
    .col-flex { display: flex; flex-direction: column; gap: 6px; }

    .input, .select {
      width: 100%;
      background: var(--bg-input);
      border: 1px solid var(--border-dim);
      color: #f1f5f9;
      border-radius: 7px;
      padding: 6px 9px;
      font-size: 12px;
      outline: none;
    }
    .input:focus, .select:focus {
      border-color: var(--cyan);
      box-shadow: 0 0 0 2px rgba(0, 240, 255, 0.14);
    }
    /* Mask sensitive tokens visually WITHOUT triggering Chrome password autofill flash! */
    .secret-input {
      -webkit-text-security: disc;
    }

    .btn {
      border: 1px solid rgba(0, 240, 255, 0.35);
      background: rgba(0, 240, 255, 0.12);
      color: var(--cyan);
      border-radius: 7px;
      padding: 6px 10px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn:hover { background: rgba(0, 240, 255, 0.24); color: #fff; }
    .btn.primary { background: linear-gradient(135deg, #06b6d4, #6366f1); border-color: transparent; color: #fff; }
    .btn.gold { border-color: rgba(245, 158, 11, 0.45); background: rgba(245, 158, 11, 0.14); color: #fcd34d; }
    .btn.danger { border-color: rgba(244, 63, 94, 0.45); background: rgba(244, 63, 94, 0.14); color: #fda4af; }
    .btn.sm { padding: 3px 7px; font-size: 10px; }

    .list-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 7px 9px;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      margin-bottom: 6px;
    }
    .list-item:hover { border-color: rgba(0, 240, 255, 0.4); }
    .list-item.picked { border-color: rgba(16, 185, 129, 0.55); background: rgba(16, 185, 129, 0.08); }
    .item-main { flex: 1; min-width: 0; }
    .item-title { font-size: 12px; color: #f1f5f9; word-break: break-word; line-height: 1.35; }
    .item-sub { font-size: 10px; color: #94a3b8; font-family: var(--mono); margin-top: 2px; }

    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 8px; }
    .kpi-box {
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      padding: 7px 8px;
      text-align: center;
    }
    .kpi-val { font-family: var(--mono); font-size: 15px; font-weight: 700; color: var(--cyan); }
    .kpi-lbl { font-size: 10px; color: #94a3b8; margin-top: 2px; }
    .kpi-target { font-family: var(--mono); font-size: 10px; font-weight: 700; color: #fbbf24; margin-top: 3px; }

    .sort-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
    .sort-chip {
      text-align: left;
      padding: 7px 9px;
      background: rgba(255,255,255,0.03);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      color: #cbd5e1;
      font-size: 11px;
      cursor: pointer;
    }
    .sort-chip:hover { border-color: var(--cyan); color: #fff; }
    .sort-chip.active {
      background: rgba(0, 240, 255, 0.16);
      border-color: var(--cyan);
      color: var(--cyan);
      font-weight: 700;
    }
    .calc-batch-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .calc-qty-input { width: 70px; text-align: center; font-family: var(--mono); font-weight: 700; color: var(--cyan); }
    .calc-batch-msg { margin-top: 6px; }
    .calc-rank-list { display: flex; flex-direction: column; gap: 5px; margin-top: 8px; }
    .calc-rank-item {
      display: grid;
      grid-template-columns: 28px minmax(0, 1fr) auto;
      align-items: center;
      gap: 7px;
      width: 100%;
      padding: 6px 8px;
      text-align: left;
      color: #e2e8f0;
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      cursor: pointer;
      font: inherit;
    }
    .calc-rank-item:hover { border-color: rgba(0, 240, 255, 0.65); background: rgba(0, 240, 255, 0.07); }
    .calc-rank-item.low-price {
      border-color: rgba(251, 191, 36, 0.7);
      background: linear-gradient(90deg, rgba(245, 158, 11, 0.15), rgba(16, 185, 129, 0.07));
      box-shadow: inset 3px 0 0 #fbbf24;
    }
    .calc-rank-no { font-family: var(--mono); font-size: 11px; font-weight: 700; color: #64748b; text-align: center; }
    .calc-rank-item.low-price .calc-rank-no { color: #fbbf24; }
    .calc-rank-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; font-weight: 650; color: #f1f5f9; }
    .calc-rank-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 2px; font-size: 10px; color: #94a3b8; }
    .calc-rank-right { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; text-align: right; }
    .calc-rank-val { font-family: var(--mono); font-size: 11.5px; font-weight: 700; color: #67e8f9; }
    .calc-rank-price { font-family: var(--mono); font-size: 10.5px; color: #fcd34d; }
    .calc-rank-item.low-price .calc-rank-price { color: #86efac; }
    .calc-tier-tag { border-color: rgba(147, 197, 253, 0.3); color: #93c5fd; background: rgba(59, 130, 246, 0.1); }
    .calc-low-tag { background: rgba(245, 158, 11, 0.22); color: #fde68a; border-color: rgba(251, 191, 36, 0.55); }

    .toast {
      position: fixed;
      bottom: 22px;
      right: 22px;
      background: rgba(9, 13, 22, 0.95);
      border: 1px solid var(--cyan);
      color: #f8fafc;
      padding: 8px 14px;
      border-radius: 9px;
      font-size: 12px;
      box-shadow: 0 10px 28px rgba(0,0,0,0.6);
      opacity: 0;
      transform: translateY(10px);
      transition: opacity 0.2s, transform 0.2s;
      pointer-events: none;
    }
    .toast.show { opacity: 1; transform: translateY(0); }

    .muted { font-size: 11px; color: #94a3b8; line-height: 1.45; }
    .tag {
      display: inline-block;
      font-family: var(--mono);
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(16, 185, 129, 0.15);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.35);
    }
    .tag.gold { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border-color: rgba(245, 158, 11, 0.35); }
    .tag.cyan { background: rgba(0, 240, 255, 0.14); color: #22d3ee; border-color: rgba(0, 240, 255, 0.35); }

    .nx-modal-overlay {
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      background: rgba(3, 7, 18, 0.72);
      backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      pointer-events: auto;
    }
    .nx-modal-overlay.open { display: flex; }
    .nx-modal-card {
      width: 440px;
      max-width: 96vw;
      background: linear-gradient(160deg, rgba(11, 18, 32, 0.98), rgba(7, 11, 20, 0.98));
      border: 1px solid rgba(245, 158, 11, 0.55);
      border-radius: 14px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.75), 0 0 28px rgba(245, 158, 11, 0.14);
      padding: 18px;
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .nx-modal-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 14px;
      font-weight: 700;
      color: #fbbf24;
    }
    .item-affix-card { width: min(680px, calc(100vw - 28px)); max-height: 86vh; gap: 9px; }
    .item-affix-card .item-affix-scroll { overflow-y: auto; min-height: 0; max-height: 58vh; padding-right: 3px; }
    .item-affix-card .affix-card { margin-bottom: 5px; }
    .item-affix-tools { display: flex; flex-direction: column; gap: 6px; }
    .item-affix-context { line-height: 1.5; }
    .nx-policy-box {
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.2);
      border-radius: 9px;
      padding: 10px 12px;
      font-size: 11.5px;
      line-height: 1.55;
      color: #cbd5e1;
    }
    .nx-policy-box code {
      font-family: var(--mono);
      font-size: 10.5px;
      color: #38bdf8;
      word-break: break-all;
    }
    .nx-badge-ok {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 5px;
      font-size: 11px;
      font-weight: 600;
      background: rgba(16, 185, 129, 0.16);
      color: #34d399;
      border: 1px solid rgba(16, 185, 129, 0.4);
    }
    .nx-badge-warn {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 5px;
      font-size: 11px;
      font-weight: 600;
      background: rgba(245, 158, 11, 0.16);
      color: #fbbf24;
      border: 1px solid rgba(245, 158, 11, 0.45);
    }

    .uq-card {
      background: linear-gradient(135deg, rgba(36, 20, 10, 0.85), rgba(15, 23, 42, 0.92));
      border: 1px solid rgba(175, 96, 37, 0.55);
      border-radius: 9px;
      padding: 9px 10px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      transition: border-color 0.15s, transform 0.12s;
    }
    .uq-card:hover { border-color: #f59e0b; transform: translateY(-1px); }
    .uq-head { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
    .uq-name { font-size: 13px; font-weight: 700; color: #fbbf24; }
    .uq-en { font-size: 10.5px; color: #94a3b8; font-family: var(--mono); }
    .uq-base { font-size: 11px; color: #38bdf8; }
    .uq-note { font-size: 11px; color: #cbd5e1; line-height: 1.4; }
    .uq-actions { display: flex; gap: 6px; margin-top: 2px; }
    .uq-actions .btn { padding: 4px 8px; font-size: 11px; }
    .spj-box { margin: 6px 0 8px; padding: 8px 9px; border-radius: 8px; background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(56, 189, 248, 0.35); }
    .spj-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 5px; font-size: 11.5px; font-weight: 600; color: #7dd3fc; }
    .spj-pills { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
    .spj-pill { padding: 4px 8px; border-radius: 6px; font-size: 11px; cursor: pointer; background: rgba(30, 41, 59, 0.9); border: 1px solid rgba(148, 163, 184, 0.28); color: #cbd5e1; transition: all .15s; }
    .spj-pill:hover { border-color: rgba(56, 189, 248, 0.65); color: #fff; }
    .spj-pill.active { background: rgba(14, 165, 233, 0.25); border-color: #38bdf8; color: #fff; box-shadow: 0 0 0 1px rgba(56, 189, 248, 0.35); }
    .spj-range { display: flex; align-items: center; gap: 6px; margin-top: 7px; font-size: 11px; color: #cbd5e1; }
    .spj-range .min-input { width: 72px; }
    .spj-list { max-height: 220px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; margin-top: 6px; padding-right: 2px; }
    .spj-row { display: flex; align-items: center; gap: 5px; padding: 5px 7px; border-radius: 6px; background: rgba(15, 23, 42, 0.78); border: 1px solid rgba(148, 163, 184, 0.16); font-size: 11.5px; }
    .spj-row.picked { border-color: rgba(56, 189, 248, 0.65); background: rgba(14, 165, 233, 0.14); }
    .spj-row .spj-lbl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #e2e8f0; }
    .spj-row .min-input { width: 48px; padding: 2px 5px; font-size: 11px; }
    .fav-drawer {
      position: fixed;
      top: 124px;
      right: 530px;
      width: 440px;
      max-width: calc(100vw - 32px);
      height: calc(100vh - 144px);
      max-height: 780px;
      background: var(--bg-glass);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      border: 1px solid rgba(245, 158, 11, 0.42);
      border-radius: 14px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.78), 0 0 24px rgba(245, 158, 11, 0.12);
      display: none;
      flex-direction: column;
      overflow: hidden;
      z-index: 2147483645;
      contain: layout style paint;
    }
    .fav-drawer.open { display: flex; }
    .bm-top { padding: 10px 12px 8px; border-bottom: 1px solid var(--border-dim); background: rgba(0,0,0,0.22); display: flex; flex-direction: column; gap: 7px; }
    .bm-views { display: flex; gap: 6px; }
    .bm-vbtn { flex: 1; padding: 6px 8px; border-radius: 7px; border: 1px solid var(--border-dim); background: rgba(15,23,42,0.7); color: #94a3b8; font-size: 11.5px; font-weight: 600; cursor: pointer; }
    .bm-vbtn.active { border-color: var(--cyan); color: #fff; background: rgba(0,240,255,0.14); }
    .bm-toolbar { display: flex; flex-wrap: wrap; gap: 5px; }
    .bm-toolbar .btn { padding: 5px 8px; font-size: 11px; }
    .bm-root-drop { margin: 6px 10px 2px; padding: 6px; text-align: center; font-size: 11px; color: #94a3b8; border: 1px dashed rgba(148,163,184,0.38); border-radius: 7px; background: rgba(15,23,42,0.45); transition: all .15s; }
    .bm-root-drop.drag-over { border-color: var(--cyan); color: #fff; background: rgba(0,240,255,0.15); }
    .bm-tree { flex: 1; overflow-y: auto; padding: 6px 10px 12px; scrollbar-width: thin; scrollbar-color: rgba(0,240,255,0.3) transparent; }
    .bm-folder, .bm-item { display: flex; align-items: center; gap: 4px; min-height: 34px; padding: 3px 6px; padding-left: calc(6px + var(--depth, 0) * 16px); border-radius: 7px; transition: background .12s; }
    .bm-folder:hover, .bm-item:hover { background: rgba(148,163,184,0.12); }
    .bm-item.current { background: rgba(0,240,255,0.14); box-shadow: inset 3px 0 0 var(--cyan); }
    .bm-folder.drag-over, .bm-item.drag-over { outline: 1.5px solid var(--cyan); background: rgba(0,240,255,0.16); }
    .bm-toggle { width: 20px; height: 24px; border: 0; background: transparent; color: #94a3b8; cursor: pointer; font-size: 11px; padding: 0; flex-shrink: 0; }
    .bm-fname { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 700; color: #f8fafc; cursor: pointer; }
    .bm-cnt { font-size: 10.5px; color: #64748b; margin-right: 4px; }
    .bm-ititle { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 0; background: transparent; color: #e2e8f0; text-align: left; font-size: 12px; cursor: pointer; padding: 4px 2px; }
    .bm-item.current .bm-ititle { color: #67e8f9; font-weight: 600; }
    .bm-ititle:hover { color: #fff; text-decoration: underline; }
    .bm-chk {
      appearance: none;
      -webkit-appearance: none;
      width: 15px;
      height: 15px;
      margin: 0 3px 0 0;
      border-radius: 4px;
      border: 1.5px solid rgba(148, 163, 184, 0.45);
      background: rgba(15, 23, 42, 0.85);
      cursor: pointer;
      flex-shrink: 0;
      position: relative;
      transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
    }
    .bm-chk:hover {
      border-color: var(--cyan);
      background: rgba(0, 240, 255, 0.1);
    }
    .bm-chk:checked {
      border-color: var(--cyan);
      background: rgba(0, 240, 255, 0.22);
      box-shadow: 0 0 8px rgba(0, 240, 255, 0.35);
    }
    .bm-chk:checked::after {
      content: '';
      position: absolute;
      left: 4px;
      top: 1px;
      width: 4px;
      height: 8px;
      border: solid #00f0ff;
      border-width: 0 2px 2px 0;
      transform: rotate(45deg);
    }
    .bm-acts { display: flex; gap: 2px; flex-shrink: 0; }
    .bm-acts button { width: 22px; height: 22px; border: 0; border-radius: 5px; background: transparent; color: #94a3b8; cursor: pointer; font-size: 12px; display: inline-flex; align-items: center; justify-content: center; }
    .bm-acts button:hover { background: rgba(255,255,255,0.12); color: #fff; }
    .bm-acts button.del:hover { background: rgba(244,63,94,0.22); color: #fda4af; }
    .bm-sync-box { margin: 8px 10px 10px; padding: 10px; border-radius: 9px; background: rgba(15,23,42,0.8); border: 1px solid var(--border-dim); }
    .reward-card { text-align: center; padding: 14px 12px; border-radius: 10px; background: linear-gradient(155deg, rgba(30,41,59,0.78), rgba(15,23,42,0.92)); border: 1px solid rgba(245,158,11,0.42); margin-top: 10px; }
    .reward-title { font-size: 13px; font-weight: 700; color: #fcd34d; margin-bottom: 4px; }
    .reward-sub { font-size: 11.5px; color: #cbd5e1; margin-bottom: 10px; }
    .reward-qr-wrap { display: inline-block; padding: 8px; background: #fff; border-radius: 10px; box-shadow: 0 6px 20px rgba(0,0,0,0.45); }
    .reward-qr-wrap img { display: block; width: 176px; height: 176px; object-fit: contain; border-radius: 4px; }
    .eq-chip.parent { border-color: rgba(0, 240, 255, 0.45); background: rgba(0, 240, 255, 0.1); color: #67e8f9; font-weight: 600; }
    .eq-chip.parent.active { background: rgba(0, 240, 255, 0.28); color: #fff; }
    .affix-card { display: flex; flex-direction: column; gap: 5px; padding: 7px 8px; border-radius: 8px; background: rgba(15, 23, 42, 0.72); border: 1px solid var(--border-dim); margin-bottom: 5px; }
    .affix-card.picked { border-color: rgba(0, 240, 255, 0.65); background: rgba(0, 240, 255, 0.09); }
    .affix-top { display: flex; align-items: center; gap: 5px; }
    .affix-top .min-input { width: 48px; padding: 2px 5px; font-size: 11px; }
    .tier-bar { display: flex; flex-wrap: wrap; gap: 4px; padding-top: 2px; }
    .tier-pill { padding: 2px 6px; border-radius: 5px; font-size: 10.5px; cursor: pointer; background: rgba(30, 41, 59, 0.92); border: 1px solid rgba(148, 163, 184, 0.28); color: #cbd5e1; transition: all .12s; white-space: nowrap; }
    .tier-pill:hover { border-color: #38bdf8; color: #fff; background: rgba(14, 165, 233, 0.24); }
    .tier-pill.t1 { border-color: rgba(251, 191, 36, 0.55); color: #fcd34d; background: rgba(245, 158, 11, 0.12); }
    .tier-pill.t1:hover { border-color: #fbbf24; background: rgba(245, 158, 11, 0.28); color: #fff; }
    .tier-pill.active { border-color: #00f0ff; background: rgba(0, 240, 255, 0.25); color: #fff; }
    .inline-pop {
      position: fixed;
      z-index: 2147483647;
      width: 520px;
      max-width: calc(100vw - 24px);
      max-height: min(560px, calc(100vh - 36px));
      background: rgba(10, 15, 28, 0.96);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(0, 240, 255, 0.45);
      border-radius: 12px;
      box-shadow: 0 22px 60px rgba(0, 0, 0, 0.85), 0 0 24px rgba(0, 240, 255, 0.14);
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    .inline-pop.open { display: flex; }
    .ipop-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 8px 11px; border-bottom: 1px solid var(--border-dim); background: linear-gradient(90deg, rgba(0,240,255,0.1), rgba(99,102,241,0.1)); }
    .ipop-title { font-size: 12px; font-weight: 700; color: #67e8f9; display: flex; align-items: center; gap: 6px; }
    .ipop-body { flex: 1; overflow-y: auto; padding: 8px 10px 10px; scrollbar-width: thin; scrollbar-color: rgba(0,240,255,0.3) transparent; }
    .ipop-top { padding: 8px 10px 6px; border-bottom: 1px solid var(--border-dim); display: flex; flex-direction: column; gap: 6px; background: rgba(0,0,0,0.22); }
    .min-input { width: 52px; text-align: center; padding: 4px 4px; font-family: var(--mono); }
  `;

  const PAGE_CARD_CSS = `
    .nexus-card-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: 6px;
      padding: 5px 8px;
      background: linear-gradient(90deg, rgba(9, 13, 22, 0.92), rgba(17, 24, 39, 0.88));
      border: 1px solid rgba(0, 240, 255, 0.26);
      border-radius: 7px;
      font-family: "JetBrains Mono", ui-monospace, monospace;
      font-size: 11px;
      color: #e2e8f0;
      contain: layout style;
    }
    .nexus-pill {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px 6px;
      border-radius: 5px;
      background: rgba(0, 240, 255, 0.12);
      border: 1px solid rgba(0, 240, 255, 0.28);
      color: #67e8f9;
      white-space: nowrap;
    }
    .nexus-pill.gold { background: rgba(245, 158, 11, 0.14); border-color: rgba(245, 158, 11, 0.38); color: #fcd34d; }
    .nexus-pill.emerald { background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.38); color: #6ee7b7; }
    .nexus-pill.indigo { background: rgba(99, 102, 241, 0.18); border-color: rgba(129, 140, 248, 0.42); color: #c7d2fe; }
    .nexus-pill.rose { background: rgba(244, 63, 94, 0.18); border-color: rgba(244, 63, 94, 0.45); color: #fda4af; }
    .nexus-card-act { margin-left: auto; display: inline-flex; gap: 5px; }
    .nexus-mini-btn {
      background: rgba(0, 240, 255, 0.12);
      border: 1px solid rgba(0, 240, 255, 0.35);
      color: #00f0ff;
      border-radius: 5px;
      padding: 2px 7px;
      font-size: 11px;
      cursor: pointer;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
    }
    .nexus-mini-btn:hover { background: rgba(0, 240, 255, 0.28); color: #fff; }
    .nexus-seller-hl { outline: 2px solid #00f0ff !important; box-shadow: 0 0 20px rgba(0, 240, 255, 0.35) !important; }
    .nexus-calc-jump-hl {
      outline: 2px solid #fbbf24 !important;
      box-shadow: 0 0 0 4px rgba(251, 191, 36, 0.18), 0 0 28px rgba(251, 191, 36, 0.38) !important;
      transition: box-shadow 0.2s ease;
      scroll-margin-top: 92px;
    }
  `;

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  class HudUI {
    constructor() {
      this.host = null;
      this.shadow = null;
      this.activeTab = 'affix';
      this.drawerOpen = false;
      this.favOpen = false;
      this.favView = 'link';
      this.favQuery = '';
      this.favExpanded = new Set(['default']);
      this.favSelected = new Set();
      this.favSyncOpen = false;
      this.inlinePopOpen = false;
      this.inlinePopMode = 'stat'; // 'stat' | 'cat'
      this.inlinePopQuery = '';
      this.inlinePopSection = '';
      this.inlinePopSide = '';
      this.inlinePopAttr = '';
      this.inlinePopAnchor = null;
      this.inlinePopGroupIdx = null;
      this.inlinePopGroupLabel = '';
      this.inlinePopEnabled = localStorage.getItem('poe2_nexus_inline_pop') !== '0';
      this.selectedCategory = '';
      this.selectedSection = '';
      this.selectedBaseEn = '';
      this.armourAttr = '';
      this.eqGridCollapsed = false;
      this.affixQuery = '';
      this.affixSide = '';
      this.uniqueQuery = '';
      this.uniqueCat = 'all';
      this.pickedStatIds = new Set();
      this.itemAffixPicker = null;
      this.itemAffixModal = null;
      this.selectedUnique = null;
      this.uniquePickedStats = new Set();
      this.specialJewelOrMode = false;
      this.specialJewelMin = '';
      this.specialJewelMax = '';
      this.specialJewelQuery = '';
      this.specialJewelRadiusKind = 'all';
      this.specialJewelPickedPills = new Set();
      this.specialJewelPickedExtras = new Set();
      this.toastTimer = null;
      this.calcJumpTimer = null;
      this.updateBusy = false;
    }

    mount(settings) {
      if (document.getElementById(HOST_ID)) return;

      if (!document.getElementById(PAGE_STYLE_ID)) {
        const st = document.createElement('style');
        st.id = PAGE_STYLE_ID;
        st.textContent = PAGE_CARD_CSS;
        document.head.appendChild(st);
      }

      this.host = document.createElement('div');
      this.host.id = HOST_ID;
      this.shadow = this.host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = SHADOW_CSS;
      this.shadow.appendChild(styleEl);

      const wrapper = document.createElement('div');
      wrapper.innerHTML = this._renderShellHtml(settings);
      this.shadow.appendChild(wrapper);
      this.itemAffixModal = document.createElement('div');
      this.itemAffixModal.className = 'nx-modal-overlay';
      this.itemAffixModal.id = 'nx-item-affix-modal';
      this.shadow.appendChild(this.itemAffixModal);
      document.documentElement.appendChild(this.host);

      this._bindShellEvents();
      this._bindNativeTradePopovers();
      this.renderTab();
    }

    // ==================== NATIVE TRADE2 DROPDOWN ANCHORED POPOVERS ====================
    _bindNativeTradePopovers() {
      const detectNativeTarget = (el) => {
        if (!el || !el.closest) return null;
        if (this.host && this.host.contains(el)) return null;
        const ms = el.closest('.multiselect');
        if (!ms) return null;
        // Ignore clicks on open native dropdown option menus
        if (el.closest('.multiselect__content-wrapper')) return null;
        // 1. Item Category dropdown inside left pane (.search-advanced-pane.blue)
        const bluePane = ms.closest('.search-advanced-pane.blue, .search-advanced-pane[class*="blue"]');
        if (bluePane) {
          const firstGroup = bluePane.querySelector('.filter-group');
          const firstMs = firstGroup?.querySelector('.filter-group-body .filter .multiselect') || firstGroup?.querySelector('.filter .multiselect');
          if (firstMs && (firstMs === ms || firstMs.contains(ms))) {
            return { mode: 'cat', anchor: ms };
          }
          return null;
        }
        // 2. "+ Add Stat Filter" dropdown inside right pane (.search-advanced-pane.brown)
        // Strictly require .filter-group .filter-group-body .filter-padded so "+ Add Stat Group" button is NEVER matched!
        const statAddMs = el.closest('.search-advanced-pane.brown .filter-group .filter-group-body .filter-padded .multiselect');
        if (statAddMs) {
          if (statAddMs.closest('.filter-group-header')) return null;
          const filterRow = statAddMs.closest('.filter');
          if (filterRow && filterRow.querySelector('input.minmax')) return null;
          const grpEl = statAddMs.closest('.filter-group');
          const pane = statAddMs.closest('.search-advanced-pane.brown, .search-advanced-pane[class*="brown"]');
          const allGroups = pane
            ? Array.from(pane.querySelectorAll('.filter-group')).filter((g) => g.querySelector('.filter-group-body'))
            : [];
          const gi = grpEl ? allGroups.indexOf(grpEl) : 0;
          const hdrTitle = grpEl?.querySelector('.filter-group-header .filter-title, .filter-group-header .multiselect__single, .filter-group-header input.filter-title');
          const gLabel = String((hdrTitle && (hdrTitle.value || hdrTitle.textContent)) || '').trim();
          return { mode: 'stat', anchor: statAddMs, groupIndex: gi >= 0 ? gi : 0, groupLabel: gLabel };
        }
        return null;
      };

      const onTrigger = async (ev) => {
        if (!this.inlinePopEnabled) return;
        const hit = detectNativeTarget(ev.target);
        if (!hit) return;
        if (hit.mode === 'stat') {
          try {
            const res = await window.NexusMain.requestBridge('GET_ACTIVE_CATEGORY', {});
            if (res && res.ok) {
              const resolved = res.category || window.NexusI18nEngine.resolveCategoryByText(res.categoryText) || '';
              this.selectedCategory = resolved;
            }
          } catch (_) {}
        }
        this.inlinePopMode = hit.mode;
        this.inlinePopAnchor = hit.anchor;
        this.inlinePopGroupIdx = typeof hit.groupIndex === 'number' ? hit.groupIndex : null;
        this.inlinePopGroupLabel = hit.groupLabel || '';
        this.inlinePopQuery = '';
        this.inlinePopSection = '';
        this.inlinePopSide = '';
        this.inlinePopAttr = '';
        if (hit.mode === 'stat' && this.selectedBaseEn) {
          this.inlinePopAttr = window.NexusI18nEngine.getArmourAttrForBase(this.selectedBaseEn, this.selectedCategory) || '';
          if (this.inlinePopAttr) this.inlinePopSection = 'normal';
        }
        this._openInlinePop(hit.anchor);
      };

      document.addEventListener('focusin', onTrigger, true);
      document.addEventListener('mousedown', (ev) => {
        // Close if clicking outside both our Shadow host and the active native anchor
        if (this.inlinePopOpen) {
          const inHost = ev.composedPath && ev.composedPath().includes(this.host);
          const inAnchor = this.inlinePopAnchor && this.inlinePopAnchor.contains(ev.target);
          if (!inHost && !inAnchor) {
            this.closeInlinePop();
          }
        }
        onTrigger(ev);
      }, true);

      // Mirror typing from native Trade2 input into our popover search
      document.addEventListener('input', (ev) => {
        if (!this.inlinePopOpen || !this.inlinePopAnchor) return;
        if (!this.inlinePopAnchor.contains(ev.target)) return;
        if (ev.target.matches && ev.target.matches('input.multiselect__input')) {
          this.inlinePopQuery = ev.target.value || '';
          const popIn = this.shadow?.querySelector('#nx-ipop-q');
          if (popIn && popIn.value !== this.inlinePopQuery) popIn.value = this.inlinePopQuery;
          this._renderInlinePopBody();
        }
      }, true);

      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && this.inlinePopOpen) this.closeInlinePop();
      });
    }

    _positionInlinePop(anchorEl) {
      const pop = this.shadow?.querySelector('#nx-inline-pop');
      if (!pop || !anchorEl) return;
      const rect = anchorEl.getBoundingClientRect();
      const popW = Math.min(520, window.innerWidth - 24);
      let left = rect.left;
      if (left + popW > window.innerWidth - 12) left = Math.max(12, window.innerWidth - popW - 12);
      const spaceBelow = window.innerHeight - rect.bottom - 14;
      const spaceAbove = rect.top - 14;
      let maxH, top;
      if (spaceBelow >= 280 || spaceBelow >= spaceAbove) {
        maxH = Math.max(240, Math.min(520, spaceBelow));
        top = Math.min(rect.bottom + 6, Math.max(12, window.innerHeight - maxH - 12));
      } else {
        maxH = Math.max(240, Math.min(520, spaceAbove));
        top = Math.max(12, rect.top - maxH - 6);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
      pop.style.width = `${Math.round(popW)}px`;
      pop.style.maxHeight = `${Math.round(maxH)}px`;
    }

    _openInlinePop(anchorEl) {
      const pop = this.shadow?.querySelector('#nx-inline-pop');
      if (!pop) return;
      this.inlinePopOpen = true;
      pop.classList.add('open');
      this._positionInlinePop(anchorEl);
      this._renderInlinePop();
    }

    closeInlinePop() {
      this.inlinePopOpen = false;
      this.shadow?.querySelector('#nx-inline-pop')?.classList.remove('open');
    }

    _renderInlinePop() {
      const pop = this.shadow?.querySelector('#nx-inline-pop');
      if (!pop) return;
      const i18n = window.NexusI18nEngine;
      const isCat = this.inlinePopMode === 'cat';
      const activeCatLabel = i18n.getCategoryLabel(this.selectedCategory);
      const sections = isCat ? [] : i18n.getSectionsForCategory(this.selectedCategory, this.selectedBaseEn, this.inlinePopAttr);
      const armourAttrs = !isCat ? i18n.getArmourAttrs(this.selectedCategory) : [];

      const sectHtml = !isCat && sections.length ? `
        <div class="sect-bar" id="nx-ipop-sects">
          <button class="sect-pill ${this.inlinePopSection === '' ? 'active' : ''}" data-isect="">全部</button>
          ${sections.map((s) => `
            <button class="sect-pill ${this.inlinePopSection === s.id ? 'active' : ''}" data-isect="${escHtml(s.id)}">
              ${escHtml(s.label)} <span style="opacity:.7">(${s.count})</span>
            </button>
          `).join('')}
        </div>
      ` : '';
      const sideHtml = !isCat ? `
        <div class="row-flex" id="nx-ipop-sides" style="margin-top:6px;flex-wrap:wrap;" title="与关键词、装备分类和分区一起过滤">
          <span class="muted">词缀位置</span>
          <button class="sect-pill ${this.inlinePopSide === '' ? 'active' : ''}" data-iside="">全部</button>
          <button class="sect-pill ${this.inlinePopSide === 'p' ? 'active' : ''}" data-iside="p">前缀</button>
          <button class="sect-pill ${this.inlinePopSide === 's' ? 'active' : ''}" data-iside="s">后缀</button>
        </div>
      ` : '';
      const attrHtml = !isCat
        && (this.inlinePopSection === '' || this.inlinePopSection === 'normal')
        && armourAttrs.length > 1 ? `
        <div class="row-flex" id="nx-ipop-attrs" style="margin-top:6px;flex-wrap:wrap;" title="参照 poe2db 的防具属性分类；仅筛选基础分区词缀，点击后自动切到基础分区">
          <span class="muted">防具属性</span>
          <button class="sect-pill ${this.inlinePopAttr === '' ? 'active' : ''}" data-iattr="">全部</button>
          ${armourAttrs.map((a) => `<button class="sect-pill ${this.inlinePopAttr === a.id ? 'active' : ''}" data-iattr="${escHtml(a.id)}">${escHtml(a.label)}</button>`).join('')}
        </div>
      ` : '';

      pop.innerHTML = `
        <div class="ipop-head">
          <div class="ipop-title">
            ${isCat
              ? '<span>🧭 选择道具分类（与官方市集同步，支持大类与近战/远程小分类）</span>'
              : `<span>⚡ 装备词条与 T 阶速选 · <strong style="color:#fcd34d;">${escHtml(activeCatLabel)}</strong>${this.inlinePopGroupIdx != null ? ` <span class="tag cyan">组#${this.inlinePopGroupIdx + 1}${this.inlinePopGroupLabel ? ' ' + escHtml(this.inlinePopGroupLabel.slice(0, 10)) : ''}</span>` : ''}</span>`}
          </div>
          <div class="row-flex" style="gap:4px;">
            ${!isCat ? '<button class="btn sm" id="nx-ipop-sw-cat">切换分类</button>' : '<button class="btn sm" id="nx-ipop-sw-stat">看词条</button>'}
            <button class="btn sm" id="nx-ipop-disable" title="关闭点击原生输入框自动弹出（可在控制台重新开启）">暂停联动</button>
            <button class="close-btn" id="nx-ipop-close" title="关闭">×</button>
          </div>
        </div>
        <div class="ipop-top">
          <input class="input" id="nx-ipop-q" type="text" autocomplete="off" spellcheck="false" value="${escHtml(this.inlinePopQuery)}" placeholder="${isCat ? '搜索道具分类，如：单手近战 / 胸甲 / 法杖 / 戒指 / 珠宝...' : '搜索当前装备词条 (中/繁/英)，左键点 T阶填最小，右键填精确区间...'}" />
          ${sectHtml}
          ${sideHtml}
          ${attrHtml}
        </div>
        <div class="ipop-body" id="nx-ipop-body"></div>
      `;

      this._renderInlinePopBody();

      pop.querySelector('#nx-ipop-close')?.addEventListener('click', () => this.closeInlinePop());
      pop.querySelector('#nx-ipop-disable')?.addEventListener('click', () => {
        this.inlinePopEnabled = false;
        localStorage.setItem('poe2_nexus_inline_pop', '0');
        this.closeInlinePop();
        this.showToast('已暂停原生输入框联动弹窗（点击控制台可照常使用）');
      });
      pop.querySelector('#nx-ipop-sw-cat')?.addEventListener('click', () => {
        this.inlinePopMode = 'cat';
        this.inlinePopQuery = '';
        this._renderInlinePop();
      });
      pop.querySelector('#nx-ipop-sw-stat')?.addEventListener('click', () => {
        this.inlinePopMode = 'stat';
        this.inlinePopQuery = '';
        this._renderInlinePop();
      });
      pop.querySelector('#nx-ipop-q')?.addEventListener('input', (e) => {
        this.inlinePopQuery = e.target.value;
        this._renderInlinePopBody();
      });
      pop.querySelector('#nx-ipop-sects')?.addEventListener('click', (e) => {
        const pill = e.target.closest('button[data-isect]');
        if (!pill) return;
        this.inlinePopSection = pill.getAttribute('data-isect');
        this.inlinePopAttr = '';
        this._renderInlinePop();
      });
      pop.querySelector('#nx-ipop-sides')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-iside]');
        if (!btn) return;
        this.inlinePopSide = btn.getAttribute('data-iside') || '';
        pop.querySelectorAll('#nx-ipop-sides button').forEach((b) => b.classList.toggle('active', b === btn));
        this._renderInlinePopBody();
      });
      pop.querySelector('#nx-ipop-attrs')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-iattr]');
        if (!btn) return;
        this.inlinePopAttr = btn.getAttribute('data-iattr') || '';
        if (this.inlinePopAttr && this.inlinePopSection !== 'normal') this.inlinePopSection = 'normal';
        this._renderInlinePop();
        this._positionInlinePop(this.inlinePopAnchor);
      });
    }

    _renderInlinePopBody() {
      const bodyEl = this.shadow?.querySelector('#nx-ipop-body');
      if (!bodyEl) return;
      const i18n = window.NexusI18nEngine;

      if (this.inlinePopMode === 'cat') {
        const q = String(this.inlinePopQuery || '').trim().toLowerCase();
        const groups = i18n.getEquipmentGroups();
        const html = `
          <div style="margin-bottom:8px;">
            <button class="eq-chip parent ${!this.selectedCategory ? 'active' : ''}" data-ipop-cat="">不限分类 (全部物品)</button>
          </div>
          ${groups.map((g) => {
            const matched = g.items.filter((it) => !q || `${it.label}|${it.en}|${it.id}`.toLowerCase().includes(q));
            if (!matched.length) return '';
            return `
              <div class="eq-group-lbl">${escHtml(g.label)}</div>
              <div class="eq-grid">
                ${matched.map((it) => `
                  <button class="eq-chip ${it.isParent ? 'parent' : ''} ${this.selectedCategory === it.id ? 'active' : ''}" data-ipop-cat="${escHtml(it.id)}" title="${escHtml(it.label)} (${it.count} 词条)">
                    ${escHtml(it.label)}
                  </button>
                `).join('')}
              </div>
            `;
          }).join('')}
        `;
        bodyEl.innerHTML = html;
        bodyEl.querySelectorAll('button[data-ipop-cat]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const cat = btn.getAttribute('data-ipop-cat');
            this.selectedCategory = cat;
            this.selectedSection = '';
            this.selectedBaseEn = '';
            this.armourAttr = '';
            this.inlinePopSection = '';
            this.inlinePopAttr = '';
            window.NexusMain.sendBridge('SET_CATEGORY', { category: cat });
            window.NexusMain.sendBridge('SET_BASE_TYPE', { baseEn: '' });
            this.showToast(cat ? `已限定分类：${btn.textContent.trim()}` : '已取消分类限定');
            if (this.drawerOpen && this.activeTab === 'affix') this.renderTab();
            this.closeInlinePop();
          });
        });
        return;
      }

      const affixes = i18n.searchAffixes({
        category: this.selectedCategory,
        section: this.inlinePopSection,
        query: this.inlinePopQuery,
        baseEn: this.selectedBaseEn,
        sideFilter: this.inlinePopSection === 'base' ? '' : this.inlinePopSide,
        armourAttr: this.inlinePopSection === 'normal' ? this.inlinePopAttr : '',
        limit: 80
      });
      bodyEl.innerHTML = this._renderAffixCardsHtml(affixes, { inlineMode: true });
      this._bindAffixContainerEvents(bodyEl, { useInlineGroup: true });
    }

    _renderShellHtml(settings) {
      const lang = settings?.lang || 'zh-CN';
      const sortOpts = window.NexusCalcEngine.getContextSortOptions()
        .map((o) => `<option value="${o.key}">${o.label}</option>`)
        .join('');

      return `
        <div class="dock" id="nx-dock">
          <div class="dock-brand" id="nx-drag" title="拖动悬浮条">
            <span class="pulse-dot"></span>
            <span class="brand-title">NEXUS·POE2</span>
          </div>
          <div class="lang-pill" id="nx-lang-pill">
            <button data-lang="zh-CN" class="${lang === 'zh-CN' ? 'active' : ''}">简</button>
            <button data-lang="zh-TW" class="${lang === 'zh-TW' ? 'active' : ''}">繁</button>
            <button data-lang="en" class="${lang === 'en' ? 'active' : ''}">EN</button>
          </div>
          <select class="dock-select" id="nx-quick-sort" title="按当前搜索结果智能排序">
            ${sortOpts}
          </select>
          <button class="dock-btn warn" id="nx-dup-pill" title="查看重复卖家">
            重复卖家 <span class="badge-num" id="nx-dup-cnt">0</span>
          </button>
          <button class="dock-btn" id="nx-toggle-drawer">控制台</button>
          <button class="dock-btn" id="nx-toggle-fav" title="打开独立收藏夹">★ 收藏夹</button>
        </div>

        <div class="drawer" id="nx-drawer">
          <div class="drawer-header" id="nx-drawer-drag" title="按住拖动面板位置（双击复位）">
            <div class="drawer-title">⚡ POE2 NEXUS COMMAND CENTER</div>
            <button class="close-btn" id="nx-close-drawer" title="收起">×</button>
          </div>
          <div class="tabs" id="nx-tabs">
            <button class="tab-btn active" data-tab="affix">词条</button>
            <button class="tab-btn" data-tab="unique">传奇库</button>
            <button class="tab-btn" data-tab="calc">计算</button>
            <button class="tab-btn" data-tab="seller">重复卖家</button>
            <button class="tab-btn" data-tab="update">热更新</button>
          </div>
          <div class="drawer-body" id="nx-body"></div>
        </div>

        <div class="fav-drawer" id="nx-fav-drawer">
          <div class="drawer-header" id="nx-fav-drag" title="按住拖动收藏夹位置（双击复位）">
            <div class="drawer-title" style="color:#fcd34d;">★ 收藏夹管理 · BOOKMARKS</div>
            <button class="close-btn" id="nx-close-fav" title="关闭">×</button>
          </div>
          <div id="nx-fav-content" style="display:flex;flex-direction:column;flex:1;min-height:0;"></div>
        </div>

        <div class="inline-pop" id="nx-inline-pop"></div>

        <div class="toast" id="nx-toast"></div>
      `;
    }

    refreshQuickSortOptions() {
      const sel = this.shadow?.querySelector('#nx-quick-sort');
      if (!sel) return;
      const calc = window.NexusCalcEngine;
      const opts = calc.getContextSortOptions();
      if (!opts.some((o) => o.key === calc.activeSort)) {
        calc.activeSort = 'default';
      }
      sel.innerHTML = opts.map((o) => `<option value="${o.key}" ${o.key === calc.activeSort ? 'selected' : ''}>${escHtml(o.label)}</option>`).join('');
      if (this.drawerOpen && this.activeTab === 'calc') {
        this.renderTab();
      }
    }

    _bindShellEvents() {
      const $ = (sel) => this.shadow.querySelector(sel);

      $('#nx-lang-pill').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-lang]');
        if (!btn) return;
        const lang = btn.getAttribute('data-lang');
        this.shadow.querySelectorAll('#nx-lang-pill button').forEach((b) => b.classList.toggle('active', b === btn));
        window.NexusMain.changeLanguage(lang);
      });

      $('#nx-quick-sort').addEventListener('change', (e) => {
        const key = e.target.value;
        const n = window.NexusCalcEngine.sortResultDom(key);
        this.showToast(`已按「${e.target.selectedOptions[0]?.textContent}」重排 ${n} 件物品`);
        if (this.activeTab === 'calc') this.renderTab();
      });

      $('#nx-dup-pill').addEventListener('click', () => this.openDrawer('seller'));
      $('#nx-toggle-drawer').addEventListener('click', () => {
        this.drawerOpen ? this.closeDrawer() : this.openDrawer();
      });
      $('#nx-close-drawer').addEventListener('click', () => this.closeDrawer());
      $('#nx-toggle-fav').addEventListener('click', () => {
        this.favOpen ? this.closeFavPanel() : this.openFavPanel();
      });
      $('#nx-close-fav').addEventListener('click', () => this.closeFavPanel());

      $('#nx-tabs').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-tab]');
        if (!btn) return;
        const nextTab = btn.getAttribute('data-tab');
        if (nextTab === this.activeTab && this.drawerOpen) return;
        this.activeTab = nextTab;
        this.shadow.querySelectorAll('#nx-tabs .tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderTab();
      });

      const dock = $('#nx-dock');
      const dragHandle = $('#nx-drag');
      let dragging = false, startX = 0, startY = 0, origRight = 18, origTop = 76;
      dragHandle.addEventListener('mousedown', (e) => {
        dragging = true;
        startX = e.clientX; startY = e.clientY;
        const rect = dock.getBoundingClientRect();
        origRight = window.innerWidth - rect.right;
        origTop = rect.top;
        e.preventDefault();
      });
      window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        dock.style.right = `${Math.max(8, origRight - (e.clientX - startX))}px`;
        dock.style.top = `${Math.max(8, origTop + (e.clientY - startY))}px`;
      });
      window.addEventListener('mouseup', () => { dragging = false; });

      // Draggable Command Center Drawer (with viewport clamping + localStorage persistence + dblclick reset)
      const drawer = $('#nx-drawer');
      const drawerHead = $('#nx-drawer-drag');
      const POS_KEY = 'poe2_nexus_drawer_pos_v1';
      const applyDrawerPos = (left, top) => {
        const w = drawer.offsetWidth || 500;
        const h = drawer.offsetHeight || 600;
        const clampedLeft = Math.max(8, Math.min(window.innerWidth - Math.min(w, window.innerWidth - 16) - 8, left));
        const clampedTop = Math.max(8, Math.min(window.innerHeight - 60, top));
        drawer.style.left = `${clampedLeft}px`;
        drawer.style.top = `${clampedTop}px`;
        drawer.style.right = 'auto';
        return { left: clampedLeft, top: clampedTop };
      };
      try {
        const saved = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
        if (saved && typeof saved.left === 'number' && typeof saved.top === 'number') {
          applyDrawerPos(saved.left, saved.top);
        }
      } catch (_) {}

      let dDragging = false, dStartX = 0, dStartY = 0, dOrigLeft = 0, dOrigTop = 124;
      drawerHead.addEventListener('mousedown', (e) => {
        if (e.target.closest('#nx-close-drawer')) return;
        dDragging = true;
        dStartX = e.clientX;
        dStartY = e.clientY;
        const rect = drawer.getBoundingClientRect();
        dOrigLeft = rect.left;
        dOrigTop = rect.top;
        e.preventDefault();
      });
      window.addEventListener('mousemove', (e) => {
        if (!dDragging) return;
        applyDrawerPos(dOrigLeft + (e.clientX - dStartX), dOrigTop + (e.clientY - dStartY));
      });
      window.addEventListener('mouseup', () => {
        if (!dDragging) return;
        dDragging = false;
        const rect = drawer.getBoundingClientRect();
        try { localStorage.setItem(POS_KEY, JSON.stringify({ left: Math.round(rect.left), top: Math.round(rect.top) })); } catch (_) {}
      });
      drawerHead.addEventListener('dblclick', (e) => {
        if (e.target.closest('#nx-close-drawer')) return;
        drawer.style.left = '';
        drawer.style.top = '';
        drawer.style.right = '';
        try { localStorage.removeItem(POS_KEY); } catch (_) {}
        this.showToast('控制台面板已复位到右侧默认位置');
      });
      // Draggable Standalone Favorites Panel
      const favDrawer = $('#nx-fav-drawer');
      const favHead = $('#nx-fav-drag');
      const FAV_POS_KEY = 'poe2_nexus_fav_pos_v1';
      const applyFavPos = (left, top) => {
        const w = favDrawer.offsetWidth || 440;
        const clampedLeft = Math.max(8, Math.min(window.innerWidth - Math.min(w, window.innerWidth - 16) - 8, left));
        const clampedTop = Math.max(8, Math.min(window.innerHeight - 60, top));
        favDrawer.style.left = `${clampedLeft}px`;
        favDrawer.style.top = `${clampedTop}px`;
        favDrawer.style.right = 'auto';
      };
      try {
        const savedFav = JSON.parse(localStorage.getItem(FAV_POS_KEY) || 'null');
        if (savedFav && typeof savedFav.left === 'number' && typeof savedFav.top === 'number') {
          applyFavPos(savedFav.left, savedFav.top);
        }
      } catch (_) {}

      let fDragging = false, fStartX = 0, fStartY = 0, fOrigLeft = 0, fOrigTop = 124;
      favHead.addEventListener('mousedown', (e) => {
        if (e.target.closest('#nx-close-fav')) return;
        fDragging = true;
        fStartX = e.clientX;
        fStartY = e.clientY;
        const rect = favDrawer.getBoundingClientRect();
        fOrigLeft = rect.left;
        fOrigTop = rect.top;
        e.preventDefault();
      });
      window.addEventListener('mousemove', (e) => {
        if (!fDragging) return;
        applyFavPos(fOrigLeft + (e.clientX - fStartX), fOrigTop + (e.clientY - fStartY));
      });
      window.addEventListener('mouseup', () => {
        if (!fDragging) return;
        fDragging = false;
        const rect = favDrawer.getBoundingClientRect();
        try { localStorage.setItem(FAV_POS_KEY, JSON.stringify({ left: Math.round(rect.left), top: Math.round(rect.top) })); } catch (_) {}
      });
      favHead.addEventListener('dblclick', (e) => {
        if (e.target.closest('#nx-close-fav')) return;
        favDrawer.style.left = '';
        favDrawer.style.top = '';
        favDrawer.style.right = '';
        try { localStorage.removeItem(FAV_POS_KEY); } catch (_) {}
        this.showToast('收藏夹面板已复位到默认位置');
      });

      window.addEventListener('resize', () => {
        if (drawer.style.left) {
          const rect = drawer.getBoundingClientRect();
          applyDrawerPos(rect.left, rect.top);
        }
        if (favDrawer.style.left) {
          const rect = favDrawer.getBoundingClientRect();
          applyFavPos(rect.left, rect.top);
        }
      });
    }

    openFavPanel() {
      this.favOpen = true;
      this.shadow.querySelector('#nx-fav-drawer')?.classList.add('open');
      this._renderFavPanel();
    }

    closeFavPanel() {
      this.favOpen = false;
      this.shadow.querySelector('#nx-fav-drawer')?.classList.remove('open');
    }

    refreshFavPanel() {
      if (this.favOpen) this._renderFavPanel();
    }

    onBookmarksChanged() {
      const data = window.NexusSyncEngine?.data || {};
      const alive = new Set([...(data.searches || []), ...(data.items || [])].map((x) => x.id));
      for (const id of Array.from(this.favSelected || [])) {
        if (!alive.has(id)) this.favSelected.delete(id);
      }
      if (this.favOpen) this.refreshFavPanel();
    }

    onSyncConfigChanged() {
      if (!this.favOpen || !this.favSyncOpen) return;
      const active = this.shadow?.activeElement;
      const syncBox = this.shadow?.querySelector('#nx-bm-sync-box');
      if (active && syncBox?.contains(active) && ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName)) return;
      this._renderFavPanel(false);
    }

    openDrawer(tab) {
      if (tab === 'fav') {
        this.openFavPanel();
        return;
      }
      if (tab) {
        this.activeTab = tab;
        this.shadow.querySelectorAll('#nx-tabs .tab-btn').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
      }
      this.drawerOpen = true;
      this.shadow.querySelector('#nx-drawer').classList.add('open');
      this.renderTab();
    }

    closeDrawer() {
      this.drawerOpen = false;
      this.shadow.querySelector('#nx-drawer').classList.remove('open');
    }

    showToast(msg) {
      const el = this.shadow?.querySelector('#nx-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(this.toastTimer);
      const duration = Math.min(7000, Math.max(2600, String(msg || '').length * 90));
      this.toastTimer = setTimeout(() => el.classList.remove('show'), duration);
    }

    updateDupCounter(count) {
      const el = this.shadow?.querySelector('#nx-dup-cnt');
      if (el) el.textContent = String(count || 0);
      if (this.drawerOpen && this.activeTab === 'seller') this.renderTab();
    }

    openItemAffixPicker(entry) {
      if (!entry || !entry.item) return;
      const i18n = window.NexusI18nEngine;
      const item = entry.item;
      const baseEn = String(item.baseType || item.typeLine || '').trim();
      const category = i18n.getCategoryForBase(baseEn) || i18n.resolveCategoryByText(baseEn) || '';
      const baseAttr = i18n.getArmourAttrForBase(baseEn, category) || '';
      const currentIds = new Set();
      const hashes = item.extended?.hashes;
      if (hashes && typeof hashes === 'object') {
        for (const entries of Object.values(hashes)) {
          if (!Array.isArray(entries)) continue;
          for (const pair of entries) {
            if (Array.isArray(pair) && pair[0]) currentIds.add(String(pair[0]));
          }
        }
      }
      for (const key of ['implicitMods', 'explicitMods', 'fracturedMods', 'enchantMods', 'desecratedMods']) {
        for (const text of item[key] || []) {
          const match = i18n.matchRolledMod(text);
          if (match.statId) currentIds.add(match.statId);
        }
      }
      this.itemAffixPicker = {
        entryId: entry.id,
        name: [item.name, item.typeLine].filter(Boolean).join(' '),
        baseEn,
        category,
        baseAttr,
        armourAttr: baseAttr,
        rarity: String(item.rarity || ''),
        side: 'all',
        query: '',
        currentIds
      };
      this._renderItemAffixModal();
    }

    _closeItemAffixModal() {
      this.itemAffixModal?.classList.remove('open');
      this.itemAffixPicker = null;
    }

    _renderItemAffixModal() {
      const modal = this.itemAffixModal;
      const picker = this.itemAffixPicker;
      if (!modal || !picker) return;
      const i18n = window.NexusI18nEngine;
      const side = picker.side || 'all';
      const baseAttr = picker.baseAttr || '';
      const attrFilter = picker.armourAttr || '';
      const armourAttrs = i18n.getArmourAttrs(picker.category);
      let affixes = [];
      if (picker.category) {
        if (side === 'base') {
          affixes = i18n.searchAffixes({
            category: picker.category, section: 'base', baseEn: picker.baseEn,
            query: picker.query, limit: 300
          });
        } else {
          affixes = i18n.searchAffixes({
            category: picker.category, section: 'normal', baseEn: picker.baseEn,
            query: picker.query, limit: 300,
            includeBase: !attrFilter || !baseAttr || attrFilter === baseAttr,
            sideFilter: side === 'p' || side === 's' ? side : '',
            armourAttr: attrFilter
          });
        }
      }
      const categoryLabel = picker.category ? i18n.getCategoryLabel(picker.category) : '未识别';
      const sideButtons = [
        ['all', '全部'],
        ['p', '前缀'],
        ['s', '后缀'],
        ['base', '基底 / 赋予技能']
      ].map(([id, label]) => `<button class="sort-chip ${side === id ? 'active' : ''}" data-item-affix-side="${id}">${label}</button>`).join('');
      const attrButtons = [
        ['', '全部'],
        ...armourAttrs.map((a) => [a.id, a.label])
      ].map(([id, label]) => `<button class="sort-chip ${attrFilter === id ? 'active' : ''}" data-item-affix-attr="${escHtml(id)}">${escHtml(label)}</button>`).join('');
      const attrBar = side !== 'base' && armourAttrs.length > 1 ? `
        <div class="row-flex" id="nx-item-affix-attr-bar" style="margin-top:5px;flex-wrap:wrap;" title="参照 poe2db 的防具属性分类；按普通词缀筛选">
          <span class="muted">防具属性</span>${attrButtons}
        </div>
      ` : '';
      const activeAttrLabel = attrFilter ? i18n.getArmourAttrLabel(attrFilter) : '';
      const emptyText = !picker.category
        ? '无法根据词库识别该物品的基底分类；请打开控制台「词条」页手动选择装备类别。'
        : '当前筛选下没有匹配的词条，请切换侧别、属性或减少关键词。';
      const contents = affixes.length
        ? this._renderAffixCardsHtml(affixes, { currentIds: picker.currentIds })
        : `<div class="muted" style="padding:12px 4px;text-align:center;">${emptyText}</div>`;

      modal.innerHTML = `
        <div class="nx-modal-card item-affix-card" id="nx-item-affix-card">
          <div class="nx-modal-title">
            <span>⚡ 该装备可用词条</span>
            <button class="btn sm" id="nx-item-affix-close">关闭</button>
          </div>
          <div class="muted item-affix-context">
            <strong style="color:#f1f5f9;">${escHtml(picker.name || '未命名物品')}</strong><br/>
            基底：${escHtml(picker.baseEn || '未知')} · 分类：${escHtml(categoryLabel)}${picker.rarity ? ` · 稀有度：${escHtml(picker.rarity)}` : ''}${baseAttr ? ` · 防具属性：${escHtml(i18n.getArmourAttrLabel(baseAttr))}` : ''}<br/>
            按该基底、防具属性与装备分类列出可用词条；切换前缀／后缀即可筛选，标记「当前」的是该物品已有词条。
          </div>
          <div class="item-affix-tools">
            <input class="input" id="nx-item-affix-q" type="text" autocomplete="off" spellcheck="false" value="${escHtml(picker.query)}" placeholder="搜索可用词条，如：抗性 / 生命 / 赋予技能..." />
            <div class="row-flex" id="nx-item-affix-side-bar">${sideButtons}</div>
            ${attrBar}
            <div class="muted" id="nx-item-affix-count">显示 ${affixes.length} 条${activeAttrLabel ? ` · 防具属性：${escHtml(activeAttrLabel)}` : ''} · 点击 +添加 写入当前市集筛选</div>
          </div>
          <div class="item-affix-scroll" id="nx-item-affix-list">${contents}</div>
        </div>
      `;
      modal.classList.add('open');
      modal.onclick = (e) => { if (e.target === modal) this._closeItemAffixModal(); };
      modal.querySelector('#nx-item-affix-close')?.addEventListener('click', () => this._closeItemAffixModal());
      modal.querySelector('#nx-item-affix-q')?.addEventListener('input', (e) => {
        picker.query = e.target.value;
        const pos = e.target.selectionStart;
        this._renderItemAffixModal();
        const next = modal.querySelector('#nx-item-affix-q');
        if (next) { next.focus(); next.setSelectionRange(pos, pos); }
      });
      modal.querySelectorAll('button[data-item-affix-side]').forEach((btn) => {
        btn.addEventListener('click', () => {
          picker.side = btn.getAttribute('data-item-affix-side') || 'all';
          this._renderItemAffixModal();
        });
      });
      modal.querySelectorAll('button[data-item-affix-attr]').forEach((btn) => {
        btn.addEventListener('click', () => {
          picker.armourAttr = btn.getAttribute('data-item-affix-attr') || '';
          this._renderItemAffixModal();
        });
      });
      this._bindAffixContainerEvents(modal.querySelector('#nx-item-affix-list'));
    }

    renderTab() {
      const body = this.shadow?.querySelector('#nx-body');
      if (!body) return;
      if (this.activeTab === 'affix') this._renderAffixTab(body);
      else if (this.activeTab === 'unique') this._renderUniqueTab(body);
      else if (this.activeTab === 'calc') this._renderCalcTab(body);
      else if (this.activeTab === 'seller') this._renderSellerTab(body);
      else if (this.activeTab === 'update') this._renderUpdateTab(body);
    }

    // ==================== TAB 1: EQUIPMENT -> SECTIONED AFFIX PICKER ====================
    _renderAffixTab(body) {
      const i18n = window.NexusI18nEngine;
      const eqGroups = i18n.getEquipmentGroups();
      const armourAttrs = i18n.getArmourAttrs(this.selectedCategory);
      if (this.armourAttr && !armourAttrs.some((a) => a.id === this.armourAttr)) this.armourAttr = '';
      const sections = i18n.getSectionsForCategory(this.selectedCategory, this.selectedBaseEn, this.armourAttr);
      const bases = i18n.getBasesForCategory(this.selectedCategory);

      let activeEqLabel = '全部装备 (未限定部位)';
      for (const g of eqGroups) {
        const hit = g.items.find((x) => x.id === this.selectedCategory);
        if (hit) { activeEqLabel = `${hit.label} (${hit.count}词条)`; break; }
      }

      let uniqueModsHtml = '';
      let spjCfg = null;
      if (this.selectedUnique) {
        const u = this.selectedUnique;
        spjCfg = i18n.getSpecialJewelConfig(u);
        const spjOptionIds = new Set((spjCfg?.options || []).map((o) => o.id));
        const spjBasePrefixes = new Set(
          (spjCfg?.options || [])
            .map((o) => (o.id.includes('|') ? o.id.split('|')[0] + '|' : ''))
            .filter(Boolean)
        );
        const uMods = i18n.getUniqueMods(u).filter((m) => {
          if (spjOptionIds.has(m.id)) return false;
          for (const pref of spjBasePrefixes) {
            if (m.id.startsWith(pref)) return false;
          }
          return true;
        });

        let spjHtml = '';
        if (spjCfg) {
          const hasPills = spjCfg.mode === 'pills_with_range' || spjCfg.mode === 'pills_only' || spjCfg.mode === 'pills_with_range_and_picker';
          const hasRange = spjCfg.mode === 'pills_with_range' || spjCfg.mode === 'pills_with_range_and_picker';
          const hasPicker = spjCfg.mode === 'searchable_picker' || spjCfg.mode === 'radius_picker' || spjCfg.mode === 'pills_with_range_and_picker';

          const pillsPart = hasPills ? `
            <div class="spj-pills" id="nx-spj-pills">
              ${spjCfg.options.map((o) => `
                <button class="spj-pill ${this.specialJewelPickedPills.has(o.id) ? 'active' : ''}" data-spj-pill="${escHtml(o.id)}" title="${escHtml(o.sub || o.id)}">
                  ${escHtml(o.label)}
                </button>
              `).join('')}
            </div>
          ` : '';

          const rangePart = hasRange ? `
            <div class="spj-range">
              <span>${escHtml(spjCfg.rangeLabel || '数值范围')}：</span>
              <input class="input min-input" id="nx-spj-min" type="text" value="${escHtml(this.specialJewelMin)}" placeholder="${escHtml(spjCfg.minPlaceholder || '最小')}" />
              <span>–</span>
              <input class="input min-input" id="nx-spj-max" type="text" value="${escHtml(this.specialJewelMax)}" placeholder="${escHtml(spjCfg.maxPlaceholder || '最大')}" />
            </div>
          ` : '';

          const radiusTabs = spjCfg.mode === 'radius_picker' ? `
            <div class="row-flex" style="gap:5px;margin-top:6px;" id="nx-spj-rkind">
              <button class="sort-chip ${this.specialJewelRadiusKind === 'all' ? 'active' : ''}" data-rkind="all">全部</button>
              <button class="sort-chip ${this.specialJewelRadiusKind === 'small' ? 'active' : ''}" data-rkind="small">小型天赋 (Small)</button>
              <button class="sort-chip ${this.specialJewelRadiusKind === 'notable' ? 'active' : ''}" data-rkind="notable">核心大点 (Notable)</button>
            </div>
          ` : '';

          const pickerPart = hasPicker ? `
            ${spjCfg.pickerTitle ? `<div class="muted" style="margin-top:8px;color:#93c5fd;font-weight:600;">${escHtml(spjCfg.pickerTitle)}</div>` : ''}
            <input class="input" id="nx-spj-q" style="margin-top:6px;" autocomplete="off" spellcheck="false" value="${escHtml(this.specialJewelQuery)}" placeholder="${escHtml(spjCfg.placeholder || '搜索专属词条 (简/繁/英)...')}" />
            ${radiusTabs}
            <div class="spj-list" id="nx-spj-list"></div>
          ` : '';

          spjHtml = `
            <div class="spj-box" id="nx-spj-box">
              <div class="spj-head">
                <span>◆ ${escHtml(spjCfg.title)}</span>
                ${spjCfg.allowOrMode ? `
                  <label class="chk-row" style="font-size:10.5px;font-weight:400;color:#cbd5e1;">
                    <input type="checkbox" id="nx-spj-or" ${this.specialJewelOrMode ? 'checked' : ''} />
                    <span>任一多选(Count)</span>
                  </label>
                ` : ''}
              </div>
              <div class="muted" style="font-size:11px;">${escHtml(spjCfg.hint)}</div>
              ${pillsPart}
              ${rangePart}
              ${pickerPart}
            </div>
          `;
        }

        const rowsHtml = uMods.length
          ? uMods.map((m, idx) => {
              const checked = this.uniquePickedStats.has(m.id);
              return `
                <div class="stat-row ${checked ? 'picked' : ''}" data-uq-mod-row="${idx}">
                  <input type="checkbox" class="uq-mod-chk" data-uq-mod-id="${escHtml(m.id)}" ${checked ? 'checked' : ''} />
                  <span class="stat-text" title="${escHtml(m.en)}">${escHtml(m.label)}</span>
                  <input class="input min-input uq-mod-min" type="text" data-uq-mod-id="${escHtml(m.id)}" placeholder="最小" />
                  <input class="input min-input uq-mod-max" type="text" data-uq-mod-id="${escHtml(m.id)}" placeholder="最大" />
                </div>
              `;
            }).join('')
          : (spjCfg ? '' : '<div class="muted">该传奇暂未内置专属词条模板，已自动定位到对应装备槽位，可在下方直接勾选词条或点击搜索。</div>');

        uniqueModsHtml = `
          <div class="section-card" style="border-color:rgba(245,158,11,0.55);background:linear-gradient(155deg, rgba(36,20,10,0.65), rgba(15,23,42,0.88));">
            <div class="section-title">
              <span style="color:#fbbf24;">✦ 当前传奇词条：${escHtml(u.displayName || u.cn || u.en)}</span>
              <button class="btn" id="nx-clear-uq-mods" style="padding:2px 7px;font-size:10.5px;">清空</button>
            </div>
            <div class="muted" style="margin-bottom:6px;">已填入传奇名称与底材（默认全部未勾选，按需勾选词条并填数值后点击下方搜索）。</div>
            ${spjHtml}
            ${rowsHtml ? `<div class="col-flex" id="nx-uq-mod-list">${rowsHtml}</div>` : ''}
            <div class="row-flex" style="margin-top:8px;">
              <button class="btn primary" id="nx-uq-do-search" style="flex:1;">🔍 按已选条件搜索市集</button>
            </div>
          </div>
        `;
      }

      const eqGridHtml = eqGroups.map((g) => `
        <div class="eq-group-lbl">${escHtml(g.label)}</div>
        <div class="eq-grid">
          ${g.items.map((it) => `
            <button class="eq-chip ${it.isParent ? 'parent' : ''} ${this.selectedCategory === it.id ? 'active' : ''}" data-eq-cat="${escHtml(it.id)}" title="${escHtml(it.label)} (${it.count}词条)">
              ${escHtml(it.label)}
            </button>
          `).join('')}
        </div>
      `).join('');

      const baseSelectHtml = bases.length > 0 ? `
        <select class="select" id="nx-base-sel" style="margin-top:6px;">
          <option value="">不限底材 (${bases.length} 种可选底材)</option>
          ${bases.map((b) => `<option value="${escHtml(b.en)}" ${this.selectedBaseEn === b.en ? 'selected' : ''}>${escHtml(b.label)} (${escHtml(b.en)})</option>`).join('')}
        </select>
      ` : '';

      const sectHtml = sections.length > 0 ? `
        <div class="sect-bar" id="nx-sect-bar">
          <button class="sect-pill ${this.selectedSection === '' ? 'active' : ''}" data-sect="">全部</button>
          ${sections.map((s) => `
            <button class="sect-pill ${this.selectedSection === s.id ? 'active' : ''}" data-sect="${escHtml(s.id)}">
              ${escHtml(s.label)} <span style="opacity:.7">(${s.count})</span>
            </button>
          `).join('')}
        </div>
      ` : '';
      const affixSideHtml = this.selectedSection !== 'base' ? `
        <div class="row-flex" id="nx-affix-side-bar" style="margin-top:6px;flex-wrap:wrap;" title="与关键词、部位和分区一起过滤">
          <span class="muted">词缀位置</span>
          <button class="sect-pill ${this.affixSide === '' ? 'active' : ''}" data-affix-side="">全部</button>
          <button class="sect-pill ${this.affixSide === 'p' ? 'active' : ''}" data-affix-side="p">前缀</button>
          <button class="sect-pill ${this.affixSide === 's' ? 'active' : ''}" data-affix-side="s">后缀</button>
        </div>
      ` : '';
      const armourAttrHtml = (this.selectedSection === '' || this.selectedSection === 'normal') && armourAttrs.length > 1 ? `
        <div class="row-flex" id="nx-armour-attr-bar" style="margin-top:6px;flex-wrap:wrap;" title="参照 poe2db 的防具属性分类；仅筛选基础分区词缀，点击后自动切到基础分区">
          <span class="muted">防具属性</span>
          <button class="sect-pill ${this.armourAttr === '' ? 'active' : ''}" data-armour-attr="">全部</button>
          ${armourAttrs.map((a) => `
            <button class="sect-pill ${this.armourAttr === a.id ? 'active' : ''}" data-armour-attr="${escHtml(a.id)}">
              ${escHtml(a.label)} <span style="opacity:.7">(${a.count})</span>
            </button>
          `).join('')}
        </div>
      ` : '';

      body.innerHTML = `
        ${uniqueModsHtml}
        <div class="section-card">
          <div class="section-title">
            <span>① 选择装备部位：<strong style="color:#fff">${escHtml(activeEqLabel)}</strong></span>
            <div class="row-flex">
              ${this.selectedCategory ? `<button class="btn sm danger" id="nx-clear-eq">重置</button>` : ''}
              <button class="btn sm" id="nx-toggle-eq">${this.eqGridCollapsed ? '展开部位' : '收起部位'}</button>
            </div>
          </div>
          ${this.eqGridCollapsed ? '' : eqGridHtml}
          ${baseSelectHtml}
        </div>
        <div class="section-card">
          <div class="section-title">
            <span>② 按装备筛选词条与 T 阶 (支持简/繁/英)</span>
            <div class="row-flex" style="gap:5px;">
              <label class="chk-row" style="font-size:10.5px;color:#94a3b8;" title="点击官方市集「添加词条筛选」或「物品分类」输入框时自动弹出浮窗">
                <input type="checkbox" id="nx-inline-pop-chk" ${this.inlinePopEnabled ? 'checked' : ''} />
                <span>原生框联动</span>
              </label>
              <button class="btn sm gold" id="nx-trigger-search-2">⚡ 立即搜索</button>
            </div>
          </div>
          <input class="input" id="nx-affix-q" autocomplete="off" spellcheck="false" value="${escHtml(this.affixQuery)}" placeholder="搜索当前装备词条（含基底 / 赋予技能），如: 火焰抗性 / 赋予技能 / 精魂..." />
          ${affixSideHtml}
          ${armourAttrHtml}
          ${sectHtml}
        </div>
        <div id="nx-affix-list"></div>
      `;

      this._renderAffixListOnly(body);

      body.querySelector('#nx-toggle-eq')?.addEventListener('click', () => {
        this.eqGridCollapsed = !this.eqGridCollapsed;
        this.renderTab();
      });

      body.querySelector('#nx-clear-eq')?.addEventListener('click', () => {
        this.selectedCategory = '';
        this.selectedSection = '';
        this.selectedBaseEn = '';
        this.armourAttr = '';
        this.affixSide = '';
        this.eqGridCollapsed = false;
        window.NexusMain.sendBridge('SET_CATEGORY', { category: '' });
        window.NexusMain.sendBridge('SET_BASE_TYPE', { baseEn: '' });
        this.renderTab();
      });

      body.querySelectorAll('button[data-eq-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = btn.getAttribute('data-eq-cat');
          this.selectedCategory = cat;
          const sects = i18n.getSectionsForCategory(cat);
          this.selectedSection = sects.some((s) => s.id === 'normal') ? 'normal' : '';
          this.selectedBaseEn = '';
          this.armourAttr = '';
          this.eqGridCollapsed = true;
          window.NexusMain.sendBridge('SET_CATEGORY', { category: cat });
          const totalPool = i18n.getCategoryAffixCount(cat);
          this.showToast(`已加载「${btn.textContent.trim()}」专用词库 (${totalPool} 条词缀)`);
          this.renderTab();
        });
      });

      body.querySelector('#nx-base-sel')?.addEventListener('change', (e) => {
        this.selectedBaseEn = e.target.value;
        this.armourAttr = i18n.getArmourAttrForBase(this.selectedBaseEn, this.selectedCategory) || '';
        if (this.armourAttr) this.selectedSection = 'normal';
        const nextSections = i18n.getSectionsForCategory(this.selectedCategory, this.selectedBaseEn, this.armourAttr);
        if (this.selectedSection && !nextSections.some((s) => s.id === this.selectedSection)) {
          this.selectedSection = nextSections.some((s) => s.id === 'normal') ? 'normal' : '';
        }
        window.NexusMain.sendBridge('SET_BASE_TYPE', { baseEn: this.selectedBaseEn });
        this.showToast(this.selectedBaseEn ? `已限定底材: ${this.selectedBaseEn}` : '已取消底材限定');
        this.renderTab();
      });

      body.querySelector('#nx-sect-bar')?.addEventListener('click', (e) => {
        const pill = e.target.closest('button[data-sect]');
        if (!pill) return;
        this.selectedSection = pill.getAttribute('data-sect');
        if (this.selectedSection === 'base') this.affixSide = '';
        this.armourAttr = '';
        this.renderTab();
      });

      body.querySelector('#nx-armour-attr-bar')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-armour-attr]');
        if (!btn) return;
        this.armourAttr = btn.getAttribute('data-armour-attr') || '';
        if (this.armourAttr && this.selectedSection !== 'normal') this.selectedSection = 'normal';
        this.renderTab();
      });

      body.querySelector('#nx-affix-side-bar')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-affix-side]');
        if (!btn) return;
        this.affixSide = btn.getAttribute('data-affix-side') || '';
        body.querySelectorAll('#nx-affix-side-bar button').forEach((b) => b.classList.toggle('active', b === btn));
        this._renderAffixListOnly(body);
      });

      body.querySelector('#nx-affix-q')?.addEventListener('input', (e) => {
        this.affixQuery = e.target.value;
        this._renderAffixListOnly(body);
      });

      body.querySelector('#nx-trigger-search-2')?.addEventListener('click', () => window.NexusMain.sendBridge('TRIGGER_SEARCH', {}));
      body.querySelector('#nx-inline-pop-chk')?.addEventListener('change', (e) => {
        this.inlinePopEnabled = e.target.checked;
        localStorage.setItem('poe2_nexus_inline_pop', this.inlinePopEnabled ? '1' : '0');
        this.showToast(this.inlinePopEnabled ? '已开启原生输入框联动浮窗' : '已关闭原生输入框联动浮窗');
      });
      body.querySelector('#nx-clear-uq-mods')?.addEventListener('click', () => {
        this.selectedUnique = null;
        this.uniquePickedStats.clear();
        this.specialJewelPickedPills.clear();
        this.specialJewelPickedExtras.clear();
        this.specialJewelMin = '';
        this.specialJewelMax = '';
        this.specialJewelQuery = '';
        this.renderTab();
      });

      if (spjCfg) {
        const spjBox = body.querySelector('#nx-spj-box');
        const syncAllActivePills = () => {
          const gType = this.specialJewelOrMode ? 'count' : 'and';
          this.specialJewelPickedPills.forEach((sid) => {
            window.NexusMain.sendBridge('ADD_STAT', {
              statId: sid,
              min: this.specialJewelMin,
              max: this.specialJewelMax,
              groupType: gType,
              countMin: 1
            });
          });
        };

        spjBox?.querySelector('#nx-spj-or')?.addEventListener('change', (e) => {
          const prevType = this.specialJewelOrMode ? 'count' : 'and';
          this.specialJewelOrMode = e.target.checked;
          const activeIds = Array.from(this.specialJewelPickedPills);
          activeIds.forEach((sid) => window.NexusMain.sendBridge('REMOVE_STAT', { statId: sid, groupType: prevType }));
          if (!this.specialJewelOrMode && activeIds.length > 1) {
            const keep = activeIds[activeIds.length - 1];
            this.specialJewelPickedPills.clear();
            this.specialJewelPickedPills.add(keep);
            spjBox.querySelectorAll('button[data-spj-pill]').forEach((b) => {
              b.classList.toggle('active', b.getAttribute('data-spj-pill') === keep);
            });
          }
          syncAllActivePills();
          this.showToast(this.specialJewelOrMode ? '已切换为「任一多选 (Count ≥ 1)」模式' : '已切换为「单选替换 (AND)」模式');
        });

        spjBox?.querySelector('#nx-spj-pills')?.addEventListener('click', (e) => {
          const pill = e.target.closest('button[data-spj-pill]');
          if (!pill) return;
          const sid = pill.getAttribute('data-spj-pill');
          const gType = this.specialJewelOrMode ? 'count' : 'and';
          if (this.specialJewelPickedPills.has(sid)) {
            this.specialJewelPickedPills.delete(sid);
            pill.classList.remove('active');
            window.NexusMain.sendBridge('REMOVE_STAT', { statId: sid });
          } else {
            if (!this.specialJewelOrMode) {
              this.specialJewelPickedPills.forEach((oldId) => {
                window.NexusMain.sendBridge('REMOVE_STAT', { statId: oldId });
              });
              this.specialJewelPickedPills.clear();
              spjBox.querySelectorAll('button[data-spj-pill]').forEach((b) => b.classList.remove('active'));
            }
            this.specialJewelPickedPills.add(sid);
            pill.classList.add('active');
            window.NexusMain.sendBridge('ADD_STAT', {
              statId: sid,
              min: this.specialJewelMin,
              max: this.specialJewelMax,
              groupType: gType,
              countMin: 1
            });
          }
        });

        const onRangeInput = () => {
          this.specialJewelMin = spjBox.querySelector('#nx-spj-min')?.value.trim() || '';
          this.specialJewelMax = spjBox.querySelector('#nx-spj-max')?.value.trim() || '';
          if (this.specialJewelPickedPills.size === 0 && spjCfg.options.length === 1 && (this.specialJewelMin || this.specialJewelMax)) {
            const onlyId = spjCfg.options[0].id;
            this.specialJewelPickedPills.add(onlyId);
            spjBox.querySelector(`button[data-spj-pill="${CSS.escape(onlyId)}"]`)?.classList.add('active');
          }
          syncAllActivePills();
        };
        spjBox?.querySelector('#nx-spj-min')?.addEventListener('input', onRangeInput);
        spjBox?.querySelector('#nx-spj-max')?.addEventListener('input', onRangeInput);

        if (spjBox?.querySelector('#nx-spj-list')) {
          this._renderSpecialJewelPickerList(spjBox, spjCfg);
          spjBox.querySelector('#nx-spj-q')?.addEventListener('input', (e) => {
            this.specialJewelQuery = e.target.value;
            this._renderSpecialJewelPickerList(spjBox, spjCfg);
          });
          spjBox.querySelector('#nx-spj-rkind')?.addEventListener('click', (e) => {
            const btn = e.target.closest('button[data-rkind]');
            if (!btn) return;
            this.specialJewelRadiusKind = btn.getAttribute('data-rkind');
            spjBox.querySelectorAll('#nx-spj-rkind button').forEach((b) => b.classList.toggle('active', b === btn));
            this._renderSpecialJewelPickerList(spjBox, spjCfg);
          });
          spjBox.querySelector('#nx-spj-list').addEventListener('click', (e) => {
            const addBtn = e.target.closest('button[data-spj-add]');
            const cntBtn = e.target.closest('button[data-spj-cnt]');
            const notBtn = e.target.closest('button[data-spj-not]');
            const btn = addBtn || cntBtn || notBtn;
            if (!btn) return;
            const sid = btn.getAttribute(addBtn ? 'data-spj-add' : (cntBtn ? 'data-spj-cnt' : 'data-spj-not'));
            const row = btn.closest('.spj-row');
            const minVal = row?.querySelector('.spj-rmin')?.value.trim() || '';
            const maxVal = row?.querySelector('.spj-rmax')?.value.trim() || '';
            if (addBtn) {
              if (this.specialJewelPickedExtras.has(sid)) {
                this.specialJewelPickedExtras.delete(sid);
                row?.classList.remove('picked');
                addBtn.textContent = '+添加';
                window.NexusMain.sendBridge('REMOVE_STAT', { statId: sid, groupType: 'and' });
              } else {
                this.specialJewelPickedExtras.add(sid);
                row?.classList.add('picked');
                addBtn.textContent = '✓已选';
                window.NexusMain.sendBridge('ADD_STAT', { statId: sid, min: minVal, max: maxVal, groupType: 'and' });
              }
            } else if (cntBtn) {
              this.specialJewelPickedExtras.add(sid);
              row?.classList.add('picked');
              window.NexusMain.sendBridge('ADD_STAT', { statId: sid, min: minVal, max: maxVal, groupType: 'count', countMin: 1 });
              this.showToast('已加入「任选 (Count ≥ 1)」词条组');
            } else if (notBtn) {
              window.NexusMain.sendBridge('ADD_NOT_STAT', { statId: sid });
              this.showToast('已加入「排除 (NOT)」词条组');
            }
          });
        }
      }

      body.querySelector('#nx-uq-do-search')?.addEventListener('click', () => {
        window.NexusMain.sendBridge('TRIGGER_SEARCH', {});
        this.showToast('已触发市集搜索');
      });

      const uqModList = body.querySelector('#nx-uq-mod-list');
      if (uqModList) {
        const syncUqMod = (rowEl) => {
          const chk = rowEl.querySelector('.uq-mod-chk');
          const sid = chk?.getAttribute('data-uq-mod-id');
          if (!sid) return;
          const minVal = rowEl.querySelector('.uq-mod-min')?.value.trim() || '';
          const maxVal = rowEl.querySelector('.uq-mod-max')?.value.trim() || '';
          if (chk.checked) {
            this.uniquePickedStats.add(sid);
            rowEl.classList.add('picked');
            window.NexusMain.sendBridge('ADD_STAT', { statId: sid, min: minVal, max: maxVal, groupType: 'and' });
          } else {
            this.uniquePickedStats.delete(sid);
            rowEl.classList.remove('picked');
            window.NexusMain.sendBridge('REMOVE_STAT', { statId: sid });
          }
        };
        uqModList.addEventListener('change', (e) => {
          const rowEl = e.target.closest('.stat-row');
          if (rowEl && e.target.classList.contains('uq-mod-chk')) syncUqMod(rowEl);
        });
        uqModList.addEventListener('input', (e) => {
          const rowEl = e.target.closest('.stat-row');
          if (rowEl && (e.target.classList.contains('uq-mod-min') || e.target.classList.contains('uq-mod-max'))) {
            const chk = rowEl.querySelector('.uq-mod-chk');
            if (chk && !chk.checked && e.target.value.trim() !== '') chk.checked = true;
            syncUqMod(rowEl);
          }
        });
      }

    }

    _renderSpecialJewelPickerList(spjBox, spjCfg) {
      const listEl = spjBox?.querySelector('#nx-spj-list');
      if (!listEl || !spjCfg) return;
      const i18n = window.NexusI18nEngine;
      let items = [];
      if (spjCfg.mode === 'radius_picker') {
        items = i18n.getRadiusPassiveStats(this.specialJewelRadiusKind, this.specialJewelQuery, 60);
      } else if (spjCfg.pickerSource === 'abyss') {
        items = i18n.getAbyssConqueredStats(this.specialJewelQuery, 40);
      } else if (spjCfg.prefix) {
        items = i18n.getStatsByPrefix(spjCfg.prefix, this.specialJewelQuery, 60, spjCfg.shortKind || '');
      }
      if (!items.length) {
        listEl.innerHTML = '<div class="muted" style="padding:8px;text-align:center;">未匹配到对应词条，请更换关键词。</div>';
        return;
      }
      listEl.innerHTML = items.map((it) => {
        const picked = this.specialJewelPickedExtras.has(it.id);
        return `
          <div class="spj-row ${picked ? 'picked' : ''}">
            ${it.tag ? `<span class="tag ${it.kind === 'notable' ? 'gold' : 'cyan'}">${escHtml(it.tag)}</span>` : ''}
            <span class="spj-lbl" title="${escHtml(it.label + ' / ' + it.en)}">${escHtml(it.shortLabel || it.label)}</span>
            ${spjCfg.hasRange ? `
              <input class="input min-input spj-rmin" type="text" placeholder="${escHtml(spjCfg.minPlaceholder || '最小')}" />
              <input class="input min-input spj-rmax" type="text" placeholder="${escHtml(spjCfg.maxPlaceholder || '最大')}" />
            ` : ''}
            <button class="btn sm primary" data-spj-add="${escHtml(it.id)}">${picked ? '✓已选' : '+添加'}</button>
            ${spjCfg.showCountBtn ? `<button class="btn sm" data-spj-cnt="${escHtml(it.id)}" title="加入任选(Count≥1)组">任选</button>` : ''}
          </div>
        `;
      }).join('');
    }

    _renderAffixCardsHtml(affixes, { inlineMode = false, currentIds = null } = {}) {
      if (!affixes.length) {
        return '<div class="muted" style="padding:10px;text-align:center;">当前装备/分区下未匹配到词条，可切换「全部」分区或更换关键词。</div>';
      }
      return affixes.map((a) => {
        const sideTag = a.side === 'p'
          ? '<span class="tag cyan">前</span>'
          : (a.side === 's' ? '<span class="tag gold">后</span>' : '');
        const sourceTag = a.source === 'skill'
          ? '<span class="tag gold">赋予技能</span>'
          : (a.source === 'implicit' ? '<span class="tag cyan">基底</span>' : '');
        const currentTag = currentIds?.has(a.id) ? '<span class="tag gold">当前</span>' : '';
        const fmtTierBtn = (t, extra = false) => {
          const minAttr = t.min !== '' && t.min != null ? String(t.min) : '';
          const maxAttr = t.max !== '' && t.max != null ? String(t.max) : '';
          const lbl = t.label ? `T${t.tier} ${t.label}` : `T${t.tier}`;
          const ilvlPart = t.ilvl !== '' && t.ilvl != null ? ` (需求物等 ${t.ilvl})` : '';
          const tip = t.hasRange
            ? `T${t.tier}${ilvlPart}: ${t.detail}&#10;左键填最小值添加 · 右键填精确[最小~最大]区间`
            : `T${t.tier}${ilvlPart} · ${t.detail}&#10;点击直接添加词条`;
          return `
            <button class="tier-pill ${!extra && t.tier === 1 ? 't1' : ''}" ${extra ? 'style="display:none;" data-tier-extra="1"' : ''} data-tier-stat="${escHtml(a.id)}" data-tier-min="${escHtml(minAttr)}" data-tier-max="${escHtml(maxAttr)}" title="${escHtml(tip)}">
              ${escHtml(lbl)}
            </button>
          `;
        };
        const visibleTiers = (a.tiers || []).slice(0, 6);
        const hiddenTiers = (a.tiers || []).slice(6);
        const tierBtns = visibleTiers.map((t) => fmtTierBtn(t, false)).join('');
        const moreBtns = hiddenTiers.length
          ? `<button class="tier-pill" data-tier-more="1" title="展开其余 ${hiddenTiers.length} 个T阶">+${hiddenTiers.length}</button>` +
            hiddenTiers.map((t) => fmtTierBtn(t, true)).join('')
          : '';
        return `
          <div class="affix-card ${this.pickedStatIds.has(a.id) ? 'picked' : ''}" data-affix-card="${escHtml(a.id)}">
            <div class="affix-top">
              <div class="item-main">
                <div class="item-title">${sideTag} ${sourceTag} ${currentTag} ${escHtml(a.label)}</div>
                <div class="item-sub">${escHtml(a.en)}</div>
              </div>
              <input class="input min-input" type="text" autocomplete="off" data-affix-min="${escHtml(a.id)}" placeholder="最小">
              <input class="input min-input" type="text" autocomplete="off" data-affix-max="${escHtml(a.id)}" placeholder="最大">
              <button class="btn sm primary" data-affix-add="${escHtml(a.id)}">+添加</button>
            </div>
            ${a.tiers && a.tiers.length ? `<div class="tier-bar">${tierBtns}${moreBtns}</div>` : ''}
          </div>
        `;
      }).join('');
    }

    _bindAffixContainerEvents(container, { useInlineGroup = false } = {}) {
      if (!container || container.dataset.affixBound === '1') return;
      container.dataset.affixBound = '1';
      const targetGroupOpts = () => (useInlineGroup && Number.isInteger(this.inlinePopGroupIdx) ? { groupIndex: this.inlinePopGroupIdx } : {});
      container.addEventListener('click', (e) => {
        const moreBtn = e.target.closest('button[data-tier-more]');
        if (moreBtn) {
          const bar = moreBtn.closest('.tier-bar');
          bar?.querySelectorAll('button[data-tier-extra]').forEach((b) => { b.style.display = ''; });
          moreBtn.remove();
          return;
        }
        const tBtn = e.target.closest('button[data-tier-stat]');
        if (tBtn) {
          const statId = tBtn.getAttribute('data-tier-stat');
          const tMin = (tBtn.getAttribute('data-tier-min') || '').trim();
          const card = tBtn.closest('.affix-card');
          const minIn = card?.querySelector('input[data-affix-min]');
          const maxIn = card?.querySelector('input[data-affix-max]');
          if (minIn) minIn.value = tMin;
          if (maxIn) maxIn.value = '';
          window.NexusMain.sendBridge('ADD_STAT', { statId, min: tMin, max: '', ...targetGroupOpts() });
          this.pickedStatIds.add(statId);
          card?.classList.add('picked');
          card?.querySelectorAll('.tier-pill').forEach((p) => p.classList.toggle('active', p === tBtn));
          this.showToast(tMin ? `已填入 ${tBtn.textContent.trim()} (≥${tMin})` : `已填入 ${tBtn.textContent.trim()}`);
          return;
        }
        const addBtn = e.target.closest('button[data-affix-add]');
        if (addBtn) {
          const statId = addBtn.getAttribute('data-affix-add');
          const card = addBtn.closest('.affix-card');
          const minVal = card?.querySelector('input[data-affix-min]')?.value.trim() || '';
          const maxVal = card?.querySelector('input[data-affix-max]')?.value.trim() || '';
          window.NexusMain.sendBridge('ADD_STAT', { statId, min: minVal, max: maxVal, ...targetGroupOpts() });
          this.pickedStatIds.add(statId);
          card?.classList.add('picked');
          this.showToast(useInlineGroup ? '已添加到当前词条组' : '已添加词条');
          return;
        }
        const notBtn = e.target.closest('button[data-affix-not]');
        if (notBtn) {
          const statId = notBtn.getAttribute('data-affix-not');
          window.NexusMain.sendBridge('ADD_NOT_STAT', { statId });
          this.showToast('已加入「排除 (NOT)」词条组');
        }
      });
      container.addEventListener('contextmenu', (e) => {
        const tBtn = e.target.closest('button[data-tier-stat]');
        if (!tBtn) return;
        e.preventDefault();
        const statId = tBtn.getAttribute('data-tier-stat');
        const tMin = (tBtn.getAttribute('data-tier-min') || '').trim();
        const tMax = (tBtn.getAttribute('data-tier-max') || '').trim();
        const card = tBtn.closest('.affix-card');
        const minIn = card?.querySelector('input[data-affix-min]');
        const maxIn = card?.querySelector('input[data-affix-max]');
        if (minIn) minIn.value = tMin;
        if (maxIn) maxIn.value = tMax;
        window.NexusMain.sendBridge('ADD_STAT', { statId, min: tMin, max: tMax, ...targetGroupOpts() });
        this.pickedStatIds.add(statId);
        card?.classList.add('picked');
        card?.querySelectorAll('.tier-pill').forEach((p) => p.classList.toggle('active', p === tBtn));
        this.showToast(tMin || tMax ? `已按精确区间 ${tBtn.textContent.trim()} 填入` : `已填入 ${tBtn.textContent.trim()}`);
      });
    }

    _renderAffixListOnly(body) {
      const listEl = body.querySelector('#nx-affix-list');
      if (!listEl) return;
      const affixes = window.NexusI18nEngine.searchAffixes({
        category: this.selectedCategory,
        section: this.selectedSection,
        query: this.affixQuery,
        limit: 80,
        baseEn: this.selectedBaseEn,
        sideFilter: this.selectedSection === 'base' ? '' : this.affixSide,
        armourAttr: this.selectedSection === 'normal' ? this.armourAttr : ''
      });
      listEl.innerHTML = this._renderAffixCardsHtml(affixes);
      this._bindAffixContainerEvents(listEl);
    }

    // ==================== TAB 1.5: UNIQUE ITEMS LIBRARY ====================
    _renderUniqueTab(body) {
      const i18n = window.NexusI18nEngine;
      const settings = window.NexusMain.settings;
      const autoSearch = Boolean(settings.uniqueAutoSearch);
      const counts = i18n.getUniqueCategoryCounts();
      const cats = [
        { id: 'all', label: `全部 (${counts.all})` },
        { id: 'armour', label: `防具 (${counts.armour})` },
        { id: 'weapon', label: `武器 (${counts.weapon})` },
        { id: 'accessory', label: `饰品 (${counts.accessory})` },
        { id: 'jewel', label: `珠宝 (${counts.jewel})` },
        { id: 'flask', label: `药剂护符 (${counts.flask})` },
        { id: 'endgame', label: `其它 (${counts.endgame})` }
      ];

      body.innerHTML = `
        <div class="section-card">
          <div class="section-title">
            <span>传奇物品资料库 (${counts.all} 件)</span>
            <button class="btn" id="nx-uq-sync" style="padding:2px 7px;font-size:10.5px;">${i18n.liveUniqueSynced ? '✓ 已同步市集' : '🔄 同步官方市集'}</button>
          </div>
          <div class="col-flex">
            <label class="chk-row" style="font-size:11.5px;">
              <input type="checkbox" id="nx-uq-autosearch" ${autoSearch ? 'checked' : ''} />
              <span>点击传奇后直接搜索（关闭时仅填入并加载词条供勾选）</span>
            </label>
            <input class="input" id="nx-uq-search" type="text" autocomplete="off" spellcheck="false" value="${escHtml(this.uniqueQuery)}" placeholder="搜中文/繁体/英文传奇名、底材或流派（如：独创、星芒、Temporalis）..." />
            <div class="row-flex" style="flex-wrap:wrap;gap:5px;" id="nx-uq-cats">
              ${cats.map((c) => `<button class="sort-chip ${this.uniqueCat === c.id ? 'active' : ''}" data-uq-cat="${c.id}">${escHtml(c.label)}</button>`).join('')}
            </div>
          </div>
        </div>
        <div class="col-flex" id="nx-uq-list"></div>
      `;

      const listEl = body.querySelector('#nx-uq-list');
      const renderList = () => {
        const isAuto = Boolean(window.NexusMain.settings.uniqueAutoSearch);
        const btnText = isAuto ? '🔍 填入并直接搜索' : '🎯 填入并选词条';
        const items = i18n.searchUniques(this.uniqueQuery, this.uniqueCat, 60);
        if (!items.length) {
          listEl.innerHTML = '<div class="muted" style="text-align:center;padding:18px;">未找到匹配的传奇物品，可尝试切换分类或输入英文/底材名。</div>';
          return;
        }
        listEl.innerHTML = items.map((u, idx) => `
          <div class="uq-card" data-uq-idx="${idx}">
            <div class="uq-head">
              <span class="uq-name">${escHtml(u.displayName)}</span>
              <div class="row-flex" style="gap:4px;">
                ${i18n.getSpecialJewelConfig(u) ? '<span class="tag gold">✦ 专属筛选</span>' : ''}
                ${u.mods?.length ? `<span class="tag cyan">${u.mods.length} 词条</span>` : ''}
                ${(u.displaySlot || u.slot) ? `<span class="tag gold">${escHtml(u.displaySlot || u.slot)}</span>` : ''}
              </div>
            </div>
            <div class="uq-en">${escHtml(u.en)}${u.displayBase ? ` · <span class="uq-base">${escHtml(u.displayBase)}</span>` : ''}</div>
            ${u.displayNote ? `<div class="uq-note">${escHtml(u.displayNote)}</div>` : ''}
            <div class="uq-actions">
              <button class="btn primary" data-uq-fill="${idx}" style="flex:1.25;">${btnText}</button>
              <button class="btn" data-uq-wiki="${idx}">📖 编年史</button>
              <button class="btn gold" data-uq-fav="${idx}">★ 收藏</button>
            </div>
          </div>
        `).join('');
        listEl._items = items;
      };
      renderList();

      body.querySelector('#nx-uq-autosearch').addEventListener('change', async (e) => {
        settings.uniqueAutoSearch = e.target.checked;
        await window.NexusMain.saveSettings();
        renderList();
        this.showToast(settings.uniqueAutoSearch ? '已开启：点击传奇将直接搜索' : '已关闭：点击传奇仅填入并加载词条');
      });

      body.querySelector('#nx-uq-search').addEventListener('input', (e) => {
        this.uniqueQuery = e.target.value;
        renderList();
      });

      body.querySelector('#nx-uq-cats').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-uq-cat]');
        if (!btn) return;
        this.uniqueCat = btn.getAttribute('data-uq-cat');
        body.querySelectorAll('#nx-uq-cats button').forEach((b) => b.classList.toggle('active', b === btn));
        renderList();
      });

      body.querySelector('#nx-uq-sync').addEventListener('click', () => {
        window.NexusMain.sendBridge('FETCH_ITEMS_DATA', {});
        this.showToast('正在从官方市集拉取最新传奇列表...');
      });

      listEl.addEventListener('click', async (e) => {
        const items = listEl._items || [];
        const fillBtn = e.target.closest('button[data-uq-fill]');
        if (fillBtn) {
          const u = items[Number(fillBtn.getAttribute('data-uq-fill'))];
          if (!u) return;
          const doAuto = Boolean(window.NexusMain.settings.uniqueAutoSearch);
          window.NexusMain.sendBridge('SET_UNIQUE_QUERY', { nameEn: u.en, baseEn: u.base, autoSearch: doAuto });

          // Always load unique's mods into Affix selector (all unchecked by default)
          this.selectedUnique = u;
          this.uniquePickedStats.clear();
          this.specialJewelPickedPills.clear();
          this.specialJewelPickedExtras.clear();
          this.specialJewelMin = '';
          this.specialJewelMax = '';
          this.specialJewelQuery = '';
          this.specialJewelRadiusKind = 'all';
          this.specialJewelOrMode = false;
          if (u.equipCat) {
            this.selectedCategory = u.equipCat;
            this.selectedSection = '';
            this.selectedBaseEn = u.base || '';
            this.armourAttr = '';
          }

          if (doAuto) {
            this.showToast(`已填入传奇「${u.displayName}」并触发搜索`);
          } else {
            this.openDrawer('affix');
            this.showToast(`已填入「${u.displayName}」并加载词条（默认未勾选，勾选后自行点击搜索）`);
          }
          return;
        }
        const wikiBtn = e.target.closest('button[data-uq-wiki]');
        if (wikiBtn) {
          const u = items[Number(wikiBtn.getAttribute('data-uq-wiki'))];
          if (u?.poe2dbUrl) window.open(u.poe2dbUrl, '_blank', 'noopener');
          return;
        }
        const favBtn = e.target.closest('button[data-uq-fav]');
        if (favBtn) {
          const u = items[Number(favBtn.getAttribute('data-uq-fav'))];
          if (!u) return;
          await window.NexusSyncEngine.saveSearch({
            title: `传奇 · ${u.displayName}`,
            url: location.href,
            query: { name: u.en, type: u.base || undefined, filters: { type_filters: { filters: { rarity: { option: 'unique' } } } } },
            note: u.displayNote || u.en
          });
          this.showToast(`已将「${u.displayName}」加入收藏`);
        }
      });
    }

    // ==================== TAB 2: SMART CONTEXT-AWARE CALC & SORT ====================
    _calcShortMetricLabel(key) {
      return ({
        totalDps: '总DPS', pDps: '物理DPS', eDps: '元素DPS', totalDph: '总DPH', pDph: '物理DPH',
        aps: '攻速', crit: '暴击', es: '能量护盾', evasion: '闪避', armour: '护甲', totalDef: '总防御',
        totalAllRes: '总抗性', totalEleRes: '总元素抗', chaosRes: '混沌抗'
      })[key] || '';
    }

    _formatCalcMetricValue(view, key) {
      if (!view || !key) return '';
      const value = Number(view[key]);
      if (!Number.isFinite(value)) return '';
      const label = this._calcShortMetricLabel(key) || key;
      if (['totalAllRes', 'totalEleRes', 'chaosRes', 'crit'].includes(key)) return `${label} ${Math.round(value)}%`;
      if (key === 'aps') return `${label} ${value.toFixed(2)}`;
      return `${label} ${Math.round(value).toLocaleString('en-US')}`;
    }

    _calcSortLabel(key) {
      const opt = window.NexusCalcEngine.getContextSortOptions().find((x) => x.key === key);
      return opt ? opt.label : (key || '默认排序');
    }

    _syncCalcQuickSortSelect() {
      const sel = this.shadow?.querySelector('#nx-quick-sort');
      if (sel) sel.value = window.NexusCalcEngine.activeSort;
    }

    _calcDomRows() {
      return Array.from(document.querySelectorAll('.results .resultset > .row[data-id]'));
    }

    _findCalcLoadMoreButton() {
      const direct = document.querySelector('.results .btn.load-more-btn, .btn.load-more-btn');
      if (direct) return direct;
      const scope = document.querySelector('.results') || document;
      for (const btn of scope.querySelectorAll('button')) {
        const label = String(btn.textContent || '').trim();
        if (/^(加载更多|load more)(\s*\(|\s*$)/i.test(label) || /load-more/i.test(btn.className)) return btn;
      }
      return null;
    }

    _updateCalcBatchView() {
      const msg = this.shadow?.querySelector('#nx-calc-batch-msg');
      if (msg) msg.textContent = window.NexusCalcEngine.batch.message || '';
    }

    _startCalcBatch() {
      const calc = window.NexusCalcEngine;
      if (calc.batch.running) return;
      const input = this.shadow?.querySelector('#nx-calc-qty');
      let requested = Math.floor(Number(input?.value));
      if (!Number.isFinite(requested) || requested < 1) {
        this.showToast('请输入大于 0 的整数计算数量');
        return;
      }
      if (!calc.allResultIds.length) {
        this.showToast('请先在官方市集发起一次搜索，再按数量自动拉取');
        return;
      }
      requested = calc.setRequestedLimit(requested);
      const target = Math.min(requested, calc.getAvailableLimit());
      if (target < 1) {
        this.showToast('当前搜索没有可拉取的结果');
        return;
      }
      const rows = this._calcDomRows().length;
      if (calc.activeSort === 'default') {
        const recommended = calc.getRecommendedSortKey();
        if (recommended !== 'default') calc.activeSort = recommended;
      }
      calc.sortResultDom(calc.activeSort);
      this._syncCalcQuickSortSelect();

      if (rows >= target) {
        calc.rankLimit = target;
        calc.batch = {
          running: false, aborted: false, target, loaded: Math.min(rows, target),
          message: `当前页面已加载 ${rows} 条，已计算前 ${target} 条。`
        };
        this.showToast(`已计算前 ${target} 条，页面与列表已按所选数据指标排序`);
        if (this.drawerOpen && this.activeTab === 'calc') this.renderTab();
        return;
      }

      const batch = {
        running: true, aborted: false, target, loaded: Math.min(rows, target),
        message: `准备自动拉取前 ${target} 条；当前页面已有 ${rows} 条…`,
        generation: calc.searchGeneration
      };
      calc.batch = batch;
      if (this.drawerOpen && this.activeTab === 'calc') this.renderTab();
      this._runCalcBatch(batch);
    }

    _startMaxCalcBatch() {
      const calc = window.NexusCalcEngine;
      const max = calc.getAvailableLimit();
      if (max < 1) {
        this.showToast('请先在官方市集发起一次搜索，再按最大数量拉取');
        return;
      }
      const input = this.shadow?.querySelector('#nx-calc-qty');
      if (input) input.value = String(max);
      calc.setRequestedLimit(max);
      this._startCalcBatch();
    }

    _stopCalcBatch() {
      const calc = window.NexusCalcEngine;
      if (!calc.batch.running) return;
      calc.batch.aborted = true;
      calc.batch.message = `正在停止… 当前已加载 ${Math.min(this._calcDomRows().length, calc.batch.target)}/${calc.batch.target} 条`;
      this._updateCalcBatchView();
      this.showToast('已请求停止自动拉取');
    }

    async _runCalcBatch(batch) {
      const calc = window.NexusCalcEngine;
      const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
      const isActive = () => calc.batch === batch && batch.generation === calc.searchGeneration;
      try {
        for (;;) {
          if (!isActive() || batch.aborted) break;
          const rows = this._calcDomRows().length;
          batch.loaded = Math.min(rows, batch.target);
          if (rows >= batch.target) {
            batch.message = `已加载 ${batch.loaded}/${batch.target} 条，正在完成排序…`;
            this._updateCalcBatchView();
            break;
          }
          batch.message = `正在拉取：页面已加载 ${batch.loaded}/${batch.target} 条…`;
          this._updateCalcBatchView();
          const btn = this._findCalcLoadMoreButton();
          if (!btn) {
            batch.message = `页面只加载了 ${batch.loaded}/${batch.target} 条，未找到「加载更多」按钮。`;
            break;
          }
          if (btn.disabled) {
            batch.message = `等待官方「加载更多」按钮恢复… 已加载 ${batch.loaded}/${batch.target} 条`;
            this._updateCalcBatchView();
            await sleep(400);
            continue;
          }
          const before = rows;
          btn.click();
          const startedAt = Date.now();
          let grew = false;
          while (Date.now() - startedAt < 20000) {
            await sleep(250);
            if (!isActive() || batch.aborted) break;
            if (this._calcDomRows().length > before) { grew = true; break; }
          }
          if (!isActive() || batch.aborted) break;
          if (!grew) {
            batch.message = `等待官方返回超时：已加载 ${batch.loaded}/${batch.target} 条，请稍后重试。`;
            break;
          }
          batch.loaded = Math.min(this._calcDomRows().length, batch.target);
          batch.message = `已加载 ${batch.loaded}/${batch.target} 条，继续拉取…`;
          this._updateCalcBatchView();
          await sleep(900);
        }
      } catch (err) {
        if (isActive()) batch.message = `拉取失败：${err?.message || err}`;
      } finally {
        if (calc.batch !== batch) return;
        const rows = this._calcDomRows().length;
        batch.running = false;
        batch.loaded = Math.min(rows, batch.target);
        if (batch.aborted) {
          batch.message = `已停止：当前已加载 ${batch.loaded}/${batch.target} 条。`;
        } else if (rows >= batch.target) {
          batch.message = `已完成：拉取前 ${batch.target} 条并计算；低于同梯度中位价 20% 的挂单已高亮。`;
        }
        if (rows > 0) calc.rankLimit = Math.max(1, Math.min(rows, batch.target));
        calc.sortResultDom(calc.activeSort);
        this._syncCalcQuickSortSelect();
        if (this.drawerOpen && this.activeTab === 'calc') this.renderTab();
      }
    }

    _renderCalcTab(body) {
      const calc = window.NexusCalcEngine;
      const opts = calc.getContextSortOptions();
      const allViews = Array.from(calc.metricsById.keys()).map((id) => calc.getActiveView(id)).filter(Boolean);
      const topDps = allViews.reduce((mx, x) => Math.max(mx, x.totalDps || 0), 0);
      const topRes = allViews.reduce((mx, x) => Math.max(mx, x.totalAllRes || x.totalEleRes || 0), 0);
      const topDef = allViews.reduce((mx, x) => Math.max(mx, x.totalDef || 0), 0);
      const available = calc.getAvailableLimit();
      const qtyValue = Math.max(1, Math.min(calc.requestedLimit || 100, available || calc.requestedLimit || 100));
      const batch = calc.batch;
      const ranked = calc.getRankedViews(calc.activeSort, calc.rankLimit || 0);
      const sortLabel = this._calcSortLabel(calc.activeSort);
      const tierMetric = ranked.length ? ranked[0].tierMetric : null;
      const tierLabel = tierMetric ? this._calcSortLabel(tierMetric) : '';
      const tierCount = ranked.find((v) => v.tierCount > 0)?.tierCount || 0;
      const displayMetric = (calc.activeSort === 'default' || calc.activeSort === 'priceAsc')
        ? (tierMetric && tierMetric !== 'default' ? tierMetric : calc.getRecommendedSortKey())
        : calc.activeSort;
      const hasSearch = calc.allResultIds.length > 0 || calc.searchTotal > 0;
      const defaultMessage = !hasSearch
        ? '请先在官方市集发起一次搜索。'
        : `当前搜索共 ${calc.searchTotal || calc.allResultIds.length} 条匹配，页面可提供前 ${available} 条结果 ID；将自动点击「加载更多」拉取前 ${qtyValue} 条并计算。`;
      const batchMessage = batch.message || defaultMessage;
      const tierDescription = (tierCount > 0 && tierMetric && tierMetric !== 'default')
        ? `同一批结果按「${tierLabel}」分成 ${tierCount} 个梯度；组内挂单价格低于同梯度中位价 20% 以上时，会以金色边框和「梯度低价」标记高亮。价格与梯度仅针对本批 ${ranked.length} 条结果，不等同市场估价。`
        : '当前没有可用的数据指标可用于价格梯度比较；请切换到 DPS、防御或抗性等指标，或先拉取并计算。';

      const chips = opts.map((opt) => `
        <button class="sort-chip ${calc.activeSort === opt.key ? 'active' : ''}" data-sort="${opt.key}">
          ${escHtml(opt.label)}
        </button>
      `).join('');

      const rankHtml = ranked.map((v) => `
        <button type="button" class="calc-rank-item ${v.lowPrice ? 'low-price' : ''}" data-calc-rank-id="${escHtml(v.id)}" title="点击定位并高亮页面中的挂单">
          <span class="calc-rank-no">#${v.rank}</span>
          <span style="min-width:0;">
            <span class="calc-rank-name" style="display:block;">${escHtml(v.name || '未命名物品')}</span>
            <span class="calc-rank-sub">
              ${v.tier > 0 ? `<span class="tag calc-tier-tag">梯度 ${v.tier}/${v.tierCount || tierCount}</span>` : ''}
              ${v.lowPrice ? `<span class="tag calc-low-tag">梯度低价 −${Math.max(20, v.priceDiscountPct || 0)}%</span>` : ''}
              ${v.account ? `<span>${escHtml(v.account)}</span>` : ''}
            </span>
          </span>
          <span class="calc-rank-right">
            <span class="calc-rank-val">${escHtml(this._formatCalcMetricValue(v, displayMetric) || '-')}</span>
            <span class="calc-rank-price">${escHtml(v.priceText || '-')}</span>
          </span>
        </button>
      `).join('');

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">${allViews.length}</div><div class="kpi-lbl">已解析物品</div></div>
          <div class="kpi-box"><div class="kpi-val">${topDps > 0 ? topDps.toFixed(0) : (topRes > 0 ? topRes + '%' : '-')}</div><div class="kpi-lbl">${topDps > 0 ? '最高DPS' : '最高总抗性'}</div></div>
          <div class="kpi-box"><div class="kpi-val">${topDef > 0 ? topDef : '-'}</div><div class="kpi-lbl">最高防御</div></div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>按数量自动拉取并计算</span><span class="muted">已解析 ${allViews.length} · 可拉取 ${available}</span></div>
          <div class="calc-batch-row">
            <label class="muted" for="nx-calc-qty">计算数量</label>
            <input class="input calc-qty-input" id="nx-calc-qty" type="number" min="1" step="1" value="${qtyValue}" ${batch.running ? 'disabled' : ''} />
            <span class="muted">条</span>
            <button class="btn" id="nx-calc-max" title="填入当前可拉取的最大数量并立即自动拉取" ${batch.running || !available ? 'disabled' : ''}>最大数量</button>
            <button class="btn primary" id="nx-calc-load" style="flex:1;" ${batch.running || !available ? 'disabled' : ''}>${batch.running ? '⏳ 自动拉取中…' : '⬇ 按数量自动拉取'}</button>
            ${batch.running ? '<button class="btn danger" id="nx-calc-stop">停止</button>' : ''}
          </div>
          <div class="muted calc-batch-msg" id="nx-calc-batch-msg">${escHtml(batchMessage)}</div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>计算规则开关</span></div>
          <div class="col-flex">
            <label class="chk-row">
              <input type="checkbox" id="nx-chk-nosock" ${calc.excludeSockets ? 'checked' : ''} />
              <span>不考虑镶嵌物（剔除符文 / 灵魂核心加成）</span>
            </label>
            <label class="chk-row">
              <input type="checkbox" id="nx-chk-q20" ${calc.normalizeQ20 ? 'checked' : ''} />
              <span>未腐化装备统一折算至 20% 品质</span>
            </label>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>按当前搜索结果智能推荐排序项</span></div>
          <div class="sort-grid">${chips}</div>
          <div class="muted" style="margin-top:8px;">
            当前排序：${escHtml(sortLabel)} · 列表 ${ranked.length} 条。点击列表项会定位并高亮页面中的原始挂单。
          </div>
        </div>

        <div class="section-card" id="nx-calc-rank-card">
          <div class="section-title"><span>按数据排序的列表</span><span class="muted">${ranked.length} 条 · ${escHtml(displayMetric && displayMetric !== 'default' ? this._calcShortMetricLabel(displayMetric) : '暂无指标')}</span></div>
          <div class="muted">${escHtml(tierDescription)}</div>
          <div class="calc-rank-list" id="nx-calc-rank-list">
            ${rankHtml || `<div class="muted" style="padding:8px 0;">${hasSearch ? '当前还没有可排序的计算结果。确认数量后点击「按数量自动拉取」。' : '先发起一次搜索；结果返回后这里会显示排序列表。'}</div>`}
          </div>
        </div>
      `;

      body.querySelector('#nx-calc-load')?.addEventListener('click', () => this._startCalcBatch());
      body.querySelector('#nx-calc-max')?.addEventListener('click', () => this._startMaxCalcBatch());
      body.querySelector('#nx-calc-stop')?.addEventListener('click', () => this._stopCalcBatch());
      body.querySelector('#nx-calc-qty')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); this._startCalcBatch(); }
      });

      const onToggleCalcMode = () => {
        calc.excludeSockets = body.querySelector('#nx-chk-nosock').checked;
        calc.normalizeQ20 = body.querySelector('#nx-chk-q20').checked;
        this.refreshQuickSortOptions();
        window.NexusMain.rerenderAllCards();
        if (calc.activeSort !== 'default') calc.sortResultDom(calc.activeSort);
        this.renderTab();
      };

      body.querySelector('#nx-chk-nosock').addEventListener('change', onToggleCalcMode);
      body.querySelector('#nx-chk-q20').addEventListener('change', onToggleCalcMode);

      body.querySelectorAll('.sort-chip').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.getAttribute('data-sort');
          const n = calc.sortResultDom(key);
          const quickSel = this.shadow.querySelector('#nx-quick-sort');
          if (quickSel) quickSel.value = key;
          this.showToast(`已完成 ${n} 件物品极速重排`);
          this.renderTab();
        });
      });

      body.querySelector('#nx-calc-rank-list')?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-calc-rank-id]');
        if (!btn) return;
        const id = btn.getAttribute('data-calc-rank-id');
        const row = document.querySelector(`.results .resultset > .row[data-id="${CSS.escape(id)}"]`);
        if (!row) {
          this.showToast('该挂单尚未出现在页面结果中，请增加自动拉取数量或稍后重试');
          return;
        }
        document.querySelectorAll('.nexus-calc-jump-hl').forEach((el) => el.classList.remove('nexus-calc-jump-hl'));
        row.classList.add('nexus-calc-jump-hl');
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        clearTimeout(this.calcJumpTimer);
        this.calcJumpTimer = setTimeout(() => row.classList.remove('nexus-calc-jump-hl'), 3200);
        this.showToast('已定位到所选挂单并高亮');
      });
    }

    // ==================== TAB 3: DUPLICATE SELLERS ====================
    _renderSellerTab(body) {
      const se = window.NexusSellerEngine;
      const stats = se.getStats();
      const dups = se.getDuplicateSellers(2);

      const rows = dups.map((s) => `
        <div class="list-item">
          <div class="item-main">
            <div class="item-title">
              <strong>${escHtml(s.account)}</strong>
              <span class="tag cyan">×${s.count} 件</span>
              <span class="tag gold">最低 ${escHtml(s.minPriceText)}</span>
            </div>
            <div class="item-sub">${s.items.slice(0, 3).map((x) => escHtml(x.name)).join(' · ')}</div>
          </div>
          <div class="col-flex">
            <button class="btn sm" data-hl-seller="${escHtml(s.account)}">定位</button>
            <button class="btn sm primary" data-filter-seller="${escHtml(s.account)}">只看他</button>
          </div>
        </div>
      `).join('') || '<div class="muted">当前已加载结果中暂无重复卖家，可点击下方「深度扫描」自动抓取更多结果进行排查。</div>';

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">${stats.scannedCount}/${stats.totalResults}</div><div class="kpi-lbl">已扫描物品</div></div>
          <div class="kpi-box"><div class="kpi-val">${stats.uniqueSellers}</div><div class="kpi-lbl">独立卖家</div></div>
          <div class="kpi-box"><div class="kpi-val" style="color:var(--gold)">${stats.duplicateSellers}</div><div class="kpi-lbl">重复卖家(≥2)</div></div>
        </div>
        <div class="section-card">
          <div class="row-flex">
            ${stats.scanning
              ? `<button class="btn danger" id="nx-stop-scan" style="flex:1;">停止扫描</button>`
              : `<button class="btn primary" id="nx-start-scan" style="flex:1;">深度扫描前 60 条 (安全限速)</button>`
            }
            <button class="btn" id="nx-seller-sort">${se.sortBy === 'count' ? '按件数↓' : '按低价↑'}</button>
          </div>
          <div class="muted" id="nx-scan-msg" style="margin-top:6px;">
            找到同一卖家打包多件符合条件的装备/通货/换界石，一次交易省去多次私聊。
          </div>
        </div>
        <div>${rows}</div>
      `;

      body.querySelector('#nx-start-scan')?.addEventListener('click', () => {
        const msgEl = body.querySelector('#nx-scan-msg');
        se.startBatchScan({ maxTotal: 60, delayMs: 1450, onProgress: (m) => { if (msgEl) msgEl.textContent = m; } });
        this.renderTab();
      });
      body.querySelector('#nx-stop-scan')?.addEventListener('click', () => { se.stopBatchScan(); this.renderTab(); });
      body.querySelector('#nx-seller-sort')?.addEventListener('click', () => { se.sortBy = se.sortBy === 'count' ? 'price' : 'count'; this.renderTab(); });

      body.addEventListener('click', (e) => {
        const hl = e.target.closest('button[data-hl-seller]');
        if (hl) {
          const acct = hl.getAttribute('data-hl-seller');
          const n = se.highlightSellerOnPage(acct);
          this.showToast(n > 0 ? `已高亮页面中 ${acct} 的 ${n} 件物品` : `该卖家物品尚未加载到DOM中，可点击「只看他」筛选`);
        }
        const flt = e.target.closest('button[data-filter-seller]');
        if (flt) {
          const acct = flt.getAttribute('data-filter-seller');
          window.NexusMain.sendBridge('SET_SELLER', { accountName: acct, autoSearch: true });
          this.showToast(`已筛选卖家: ${acct}`);
        }
      });
    }

    // ==================== STANDALONE FAVORITES PANEL (poe2-tradetools style) ====================
    _normalizeTradeUrl(u) {
      try {
        const parsed = new URL(u || '');
        parsed.hash = '';
        return parsed.toString().replace(/\/+$/, '');
      } catch (_) {
        return String(u || '').trim();
      }
    }

    _renderFavPanel(preserveDrafts = true) {
      const host = this.shadow?.querySelector('#nx-fav-content');
      if (!host) return;
      const sync = window.NexusSyncEngine;
      const data = sync.data;
      const cfg = sync.syncConfig;
      const focusedBefore = this.shadow?.activeElement;
      const focusId = focusedBefore && host.contains(focusedBefore) ? focusedBefore.id : '';
      const focusSelection = focusId && typeof focusedBefore.selectionStart === 'number'
        ? [focusedBefore.selectionStart, focusedBefore.selectionEnd]
        : null;
      const drafts = new Map();
      if (preserveDrafts) {
        host.querySelectorAll('input[id], select[id], textarea[id]').forEach((el) => {
          if (el.type === 'file' || el.type === 'checkbox') return;
          drafts.set(el.id, el.value);
        });
      }
      const curUrlNorm = this._normalizeTradeUrl(window.location.href);
      const q = String(this.favQuery || '').trim().toLowerCase();

      const allFolders = (data.folders || []).filter((f) => f && f.id !== 'default');
      const subFolders = (parentId) => allFolders.filter((f) => (f.parentId || null) === (parentId || null));
      const linksIn = (fid) => (data.searches || []).filter((s) => (s.folderId || 'default') === fid)
        .filter((s) => !q || `${s.title || ''}|${s.url || ''}|${s.note || ''}`.toLowerCase().includes(q));
      const itemsIn = (fid) => (data.items || []).filter((it) => (it.folderId || 'default') === fid)
        .filter((it) => !q || `${it.name || ''}|${it.priceText || ''}`.toLowerCase().includes(q));

      const countTotalInFolder = (fid) => {
        const direct = linksIn(fid).length;
        return direct + subFolders(fid).reduce((acc, cf) => acc + countTotalInFolder(cf.id), 0);
      };

      const renderFolderRows = (folder, depth) => {
        const isDefault = folder.id === 'default';
        const expanded = this.favExpanded.has(folder.id) || Boolean(q);
        const cnt = countTotalInFolder(folder.id);
        let html = `
          <div class="bm-folder" style="--depth:${depth}" data-bm-folder="${escHtml(folder.id)}" draggable="${isDefault ? 'false' : 'true'}">
            <button class="bm-toggle" data-bm-toggle="${escHtml(folder.id)}">${expanded ? '▾' : '▸'}</button>
            <span class="bm-fname" data-bm-toggle="${escHtml(folder.id)}">📁 ${escHtml(folder.name)}</span>
            <span class="bm-cnt">(${cnt})</span>
            <span class="bm-acts">
              <button data-bm-add-here="${escHtml(folder.id)}" title="收藏当前页到此文件夹">＋</button>
              <button data-bm-new-sub="${escHtml(folder.id)}" title="新建子文件夹">📂</button>
              ${cnt > 0 ? `<button data-bm-open-all="${escHtml(folder.id)}" title="新标签打开此文件夹全部链接">↗</button>` : ''}
              ${!isDefault ? `<button data-bm-ren-f="${escHtml(folder.id)}" title="重命名文件夹">✎</button>` : ''}
              ${!isDefault ? `<button class="del" data-bm-del-f="${escHtml(folder.id)}" title="删除文件夹">×</button>` : ''}
            </span>
          </div>
        `;
        if (expanded) {
          for (const child of subFolders(folder.id)) {
            html += renderFolderRows(child, depth + 1);
          }
          if (this.favView === 'link') {
            for (const s of linksIn(folder.id)) {
              const isCur = this._normalizeTradeUrl(s.url) === curUrlNorm;
              const checked = this.favSelected.has(s.id);
              const tip = [s.title, s.note ? `备注: ${s.note}` : '', s.url, '左键当前页打开 · 右键新标签打开'].filter(Boolean).join('\n');
              html += `
                <div class="bm-item ${isCur ? 'current' : ''}" style="--depth:${depth + 1}" data-bm-item="${escHtml(s.id)}" data-bm-kind="link" draggable="true">
                  <input type="checkbox" class="bm-chk" data-bm-chk="${escHtml(s.id)}" ${checked ? 'checked' : ''} />
                  <button class="bm-ititle" data-bm-open-link="${escHtml(s.id)}" title="${escHtml(tip)}">${escHtml(s.title)}</button>
                  <span class="bm-acts">
                    <button data-bm-upd-link="${escHtml(s.id)}" title="用当前页面更新此收藏">↻</button>
                    <button data-bm-ren-link="${escHtml(s.id)}" title="重命名">✎</button>
                    <button class="del" data-bm-del-link="${escHtml(s.id)}" title="删除">×</button>
                  </span>
                </div>
              `;
            }
          } else {
            for (const it of itemsIn(folder.id)) {
              const checked = this.favSelected.has(it.id);
              const m = it.metrics || {};
              const tip = [
                it.name,
                it.priceText ? `价格: ${it.priceText}` : '',
                m.totalDps ? `DPS: ${Math.round(m.totalDps)}` : '',
                m.totalDef ? `综合防御: ${Math.round(m.totalDef)}` : '',
                m.totalEleRes ? `元素抗性: ${m.totalEleRes}%` : ''
              ].filter(Boolean).join('\n');
              html += `
                <div class="bm-item" style="--depth:${depth + 1}" data-bm-item="${escHtml(it.id)}" data-bm-kind="equipment" draggable="true">
                  <input type="checkbox" class="bm-chk" data-bm-chk="${escHtml(it.id)}" ${checked ? 'checked' : ''} />
                  <button class="bm-ititle" data-bm-open-eq="${escHtml(it.id)}" title="${escHtml(tip)}">
                    ${escHtml(it.name)}${it.priceText ? ` <span class="tag gold">${escHtml(it.priceText)}</span>` : ''}
                  </button>
                  <span class="bm-acts">
                    <button data-bm-ren-eq="${escHtml(it.id)}" title="重命名">✎</button>
                    <button class="del" data-bm-del-eq="${escHtml(it.id)}" title="删除">×</button>
                  </span>
                </div>
              `;
            }
          }
        }
        return html;
      };

      const treeHtml =
        renderFolderRows({ id: 'default', name: this.favView === 'equipment' ? '装备收藏' : '默认文件夹' }, 0) +
        subFolders(null).map((f) => renderFolderRows(f, 0)).join('');

      const syncBoxHtml = this.favSyncOpen ? `
        <div class="bm-sync-box" id="nx-bm-sync-box">
          <div class="col-flex">
            <select class="select" id="nx-sync-provider">
              <option value="gist" ${cfg.provider === 'gist' ? 'selected' : ''}>GitHub Gist (PAT 私有同步)</option>
              <option value="webdav" ${cfg.provider === 'webdav' ? 'selected' : ''}>WebDAV (坚果云 / Nextcloud / Alist)</option>
            </select>
            ${cfg.provider === 'gist' ? `
              <input class="input" id="nx-gist-token" type="password" autocomplete="off" value="${escHtml(cfg.gistToken || '')}" placeholder="GitHub Token (gist 权限)" />
              <input class="input" id="nx-gist-id" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.gistId || '')}" placeholder="Gist ID (留空首次自动创建)" />
            ` : `
              <input class="input" id="nx-dav-url" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.webdavUrl || '')}" placeholder="WebDAV 地址，如 https://dav.jianguoyun.com/dav/poe2" />
              <input class="input" id="nx-dav-path" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.webdavPath || 'poe2-nexus-bookmarks.json')}" placeholder="远端文件路径（默认 poe2-nexus-bookmarks.json）" />
              <div class="row-flex">
                <input class="input" id="nx-dav-user" type="text" autocomplete="off" value="${escHtml(cfg.webdavUser || '')}" placeholder="用户名" />
                <input class="input" id="nx-dav-pass" type="password" autocomplete="off" value="${escHtml(cfg.webdavPass || '')}" placeholder="应用密码" />
              </div>
            `}
            <div class="row-flex">
              <button class="btn primary" id="nx-sync-now" style="flex:1;">☁ 立即双向同步</button>
              <button class="btn" id="nx-sync-test">🔌 测试连接</button>
            </div>
            <div class="row-flex">
              <button class="btn" id="nx-export-json">导出</button>
              <button class="btn" id="nx-import-json">导入</button>
              <input type="file" id="nx-import-file" accept=".json" style="display:none;" />
            </div>
          </div>
        </div>
      ` : '';

      host.innerHTML = `
        <div class="bm-top">
          <div class="bm-toolbar">
            <button class="btn primary" id="nx-bm-add-cur">＋ 收藏当前页</button>
            <button class="btn" id="nx-bm-new-folder">📁 新建文件夹</button>
            <button class="btn danger" id="nx-bm-bulk-del" ${this.favSelected.size ? '' : 'disabled'}>删除所选 (${this.favSelected.size})</button>
            <button class="btn" id="nx-bm-toggle-sync" style="margin-left:auto;">${this.favSyncOpen ? '收起同步' : '☁ 同步'}</button>
          </div>
          <input class="input" id="nx-bm-search" type="text" autocomplete="off" spellcheck="false" value="${escHtml(this.favQuery)}" placeholder="搜索收藏标题 / 备注..." />
        </div>
        <div class="bm-root-drop" id="nx-bm-root-drop">拖到这里可移至根目录 / 默认文件夹</div>
        <div class="bm-tree" id="nx-bm-tree">${treeHtml}</div>
        ${syncBoxHtml}
      `;

      // Preserve in-progress form input and focus when another page syncs
      // bookmarks and triggers a live re-render.
      for (const [id, value] of drafts) {
        const el = host.querySelector(`#${id}`);
        if (el && el.type !== 'file') el.value = value;
      }
      if (focusId) {
        const focusEl = host.querySelector(`#${focusId}`);
        if (focusEl) {
          focusEl.focus({ preventScroll: true });
          if (focusSelection && typeof focusEl.setSelectionRange === 'function') {
            try { focusEl.setSelectionRange(focusSelection[0], focusSelection[1]); } catch (_) {}
          }
        }
      }

      // View switch
      host.querySelectorAll('button[data-bm-view]').forEach((b) => {
        b.addEventListener('click', () => {
          this.favView = b.getAttribute('data-bm-view');
          this.favSelected.clear();
          this._renderFavPanel();
        });
      });

      // Search input (preserve focus)
      const qInput = host.querySelector('#nx-bm-search');
      qInput?.addEventListener('input', (e) => {
        this.favQuery = e.target.value;
        const pos = e.target.selectionStart;
        this._renderFavPanel();
        const nextIn = this.shadow.querySelector('#nx-bm-search');
        if (nextIn) { nextIn.focus(); nextIn.setSelectionRange(pos, pos); }
      });

      // Add current page
      const addCurrentTo = async (folderId) => {
        const defaultTitle = (document.title || 'POE2 市集搜索').replace(/\s*-\s*Path of Exile.*$/i, '').trim() || 'POE2 搜索';
        const title = prompt('输入收藏名称（直接回车使用默认名）：', defaultTitle);
        if (title === null) return;
        await sync.saveSearch({ title: title.trim() || defaultTitle, url: window.location.href, folderId: folderId || 'default' });
        localStorage.setItem('poe2-nexus-last-folder', folderId || 'default');
        this.favExpanded.add(folderId || 'default');
        this.showToast('已收藏当前搜索页');
      };
      host.querySelector('#nx-bm-add-cur')?.addEventListener('click', () => {
        addCurrentTo(localStorage.getItem('poe2-nexus-last-folder') || 'default');
      });

      // New root folder
      host.querySelector('#nx-bm-new-folder')?.addEventListener('click', async () => {
        const name = prompt('新建文件夹名称：');
        if (!name || !name.trim()) return;
        const f = await sync.addFolder(name.trim(), null);
        this.favExpanded.add(f.id);
        this.showToast(`已新建文件夹「${f.name}」`);
      });

      // Clear all equipment
      host.querySelector('#nx-bm-clear-eq')?.addEventListener('click', async () => {
        if (!confirm('确认清空全部已收藏装备？')) return;
        this.favSelected.clear();
        await sync.clearItems();
        this.showToast('已清空全部装备收藏');
      });

      // Bulk delete
      host.querySelector('#nx-bm-bulk-del')?.addEventListener('click', async () => {
        if (!this.favSelected.size) return;
        const n = this.favSelected.size;
        if (!confirm(`确认删除选中的 ${n} 条收藏？`)) return;
        const ids = new Set(this.favSelected);
        this.favSelected.clear();
        if (this.favView === 'link') await sync.deleteSearches(ids);
        else await sync.deleteItems(ids);
        this.showToast(`已删除 ${n} 条收藏`);
      });

      // Toggle cloud sync box
      host.querySelector('#nx-bm-toggle-sync')?.addEventListener('click', () => {
        this.favSyncOpen = !this.favSyncOpen;
        this._renderFavPanel();
      });

      // Tree click & contextmenu delegation
      const tree = host.querySelector('#nx-bm-tree');
      tree.addEventListener('change', (e) => {
        const chk = e.target.closest('input[data-bm-chk]');
        if (!chk) return;
        const id = chk.getAttribute('data-bm-chk');
        if (chk.checked) this.favSelected.add(id); else this.favSelected.delete(id);
        const delBtn = host.querySelector('#nx-bm-bulk-del');
        if (delBtn) {
          delBtn.disabled = this.favSelected.size === 0;
          delBtn.textContent = `删除所选 (${this.favSelected.size})`;
        }
      });

      tree.addEventListener('contextmenu', (e) => {
        const linkBtn = e.target.closest('button[data-bm-open-link]');
        if (!linkBtn) return;
        e.preventDefault();
        const s = (data.searches || []).find((x) => x.id === linkBtn.getAttribute('data-bm-open-link'));
        if (s?.url) window.open(s.url, '_blank', 'noopener');
      });

      tree.addEventListener('click', async (e) => {
        const toggleEl = e.target.closest('[data-bm-toggle]');
        if (toggleEl) {
          const fid = toggleEl.getAttribute('data-bm-toggle');
          if (this.favExpanded.has(fid)) this.favExpanded.delete(fid); else this.favExpanded.add(fid);
          this._renderFavPanel();
          return;
        }
        const addHere = e.target.closest('button[data-bm-add-here]');
        if (addHere) { await addCurrentTo(addHere.getAttribute('data-bm-add-here')); return; }

        const newSub = e.target.closest('button[data-bm-new-sub]');
        if (newSub) {
          const pid = newSub.getAttribute('data-bm-new-sub');
          const name = prompt('新建子文件夹名称：');
          if (!name || !name.trim()) return;
          const f = await sync.addFolder(name.trim(), pid);
          this.favExpanded.add(pid);
          this.favExpanded.add(f.id);
          return;
        }
        const openAll = e.target.closest('button[data-bm-open-all]');
        if (openAll) {
          const fid = openAll.getAttribute('data-bm-open-all');
          const list = linksIn(fid);
          if (list.length > 8 && !confirm(`将在新标签页打开 ${list.length} 个链接，确认继续？`)) return;
          list.forEach((s) => { if (s.url) window.open(s.url, '_blank', 'noopener'); });
          return;
        }
        const renF = e.target.closest('button[data-bm-ren-f]');
        if (renF) {
          const fid = renF.getAttribute('data-bm-ren-f');
          const cur = (data.folders || []).find((f) => f.id === fid);
          const next = prompt('重命名文件夹：', cur?.name || '');
          if (next && next.trim()) await sync.renameFolder(fid, next.trim());
          return;
        }
        const delF = e.target.closest('button[data-bm-del-f]');
        if (delF) {
          const fid = delF.getAttribute('data-bm-del-f');
          if (confirm('删除此文件夹？（其中的收藏将保留并移回默认文件夹）')) await sync.deleteFolder(fid);
          return;
        }
        const openLink = e.target.closest('button[data-bm-open-link]');
        if (openLink) {
          const s = (data.searches || []).find((x) => x.id === openLink.getAttribute('data-bm-open-link'));
          if (s?.url) window.location.href = s.url;
          return;
        }
        const updLink = e.target.closest('button[data-bm-upd-link]');
        if (updLink) {
          const id = updLink.getAttribute('data-bm-upd-link');
          await sync.updateSearch(id, { url: window.location.href });
          this.showToast('已用当前页面链接更新收藏');
          return;
        }
        const renLink = e.target.closest('button[data-bm-ren-link]');
        if (renLink) {
          const id = renLink.getAttribute('data-bm-ren-link');
          const cur = (data.searches || []).find((x) => x.id === id);
          const next = prompt('重命名收藏：', cur?.title || '');
          if (next && next.trim()) await sync.updateSearch(id, { title: next.trim() });
          return;
        }
        const delLink = e.target.closest('button[data-bm-del-link]');
        if (delLink) {
          const id = delLink.getAttribute('data-bm-del-link');
          this.favSelected.delete(id);
          await sync.deleteSearch(id);
          return;
        }
        const openEq = e.target.closest('button[data-bm-open-eq]');
        if (openEq) {
          const it = (data.items || []).find((x) => x.id === openEq.getAttribute('data-bm-open-eq'));
          if (it?.url) window.open(it.url, '_blank', 'noopener');
          return;
        }
        const renEq = e.target.closest('button[data-bm-ren-eq]');
        if (renEq) {
          const id = renEq.getAttribute('data-bm-ren-eq');
          const cur = (data.items || []).find((x) => x.id === id);
          const next = prompt('重命名装备收藏：', cur?.name || '');
          if (next && next.trim()) await sync.renameItem(id, next.trim());
          return;
        }
        const delEq = e.target.closest('button[data-bm-del-eq]');
        if (delEq) {
          const id = delEq.getAttribute('data-bm-del-eq');
          this.favSelected.delete(id);
          await sync.deleteItem(id);
        }
      });

      // Drag & Drop for folders, links, and equipment
      let dragPayload = null;
      tree.addEventListener('dragstart', (e) => {
        const fEl = e.target.closest('.bm-folder[data-bm-folder]');
        const iEl = e.target.closest('.bm-item[data-bm-item]');
        if (iEl) {
          dragPayload = { type: iEl.getAttribute('data-bm-kind'), id: iEl.getAttribute('data-bm-item') };
          e.dataTransfer.effectAllowed = 'move';
        } else if (fEl && fEl.getAttribute('data-bm-folder') !== 'default') {
          dragPayload = { type: 'folder', id: fEl.getAttribute('data-bm-folder') };
          e.dataTransfer.effectAllowed = 'move';
        }
      });
      tree.addEventListener('dragover', (e) => {
        if (!dragPayload) return;
        const target = e.target.closest('.bm-folder, .bm-item');
        if (!target) return;
        e.preventDefault();
        tree.querySelectorAll('.drag-over').forEach((x) => x.classList.remove('drag-over'));
        target.classList.add('drag-over');
      });
      tree.addEventListener('dragleave', (e) => {
        e.target.closest('.bm-folder, .bm-item')?.classList.remove('drag-over');
      });
      tree.addEventListener('drop', async (e) => {
        if (!dragPayload) return;
        e.preventDefault();
        tree.querySelectorAll('.drag-over').forEach((x) => x.classList.remove('drag-over'));
        const fTarget = e.target.closest('.bm-folder[data-bm-folder]');
        const iTarget = e.target.closest('.bm-item[data-bm-item]');
        const payload = dragPayload;
        dragPayload = null;
        if (fTarget) {
          const targetFid = fTarget.getAttribute('data-bm-folder');
          if (payload.type === 'folder') await sync.moveFolder(payload.id, targetFid);
          else if (payload.type === 'link') await sync.moveSearch(payload.id, targetFid);
          else if (payload.type === 'equipment') await sync.moveItem(payload.id, targetFid);
          this.favExpanded.add(targetFid);
        } else if (iTarget && payload.type === 'link') {
          await sync.reorderSearch(payload.id, iTarget.getAttribute('data-bm-item'));
        }
      });

      const rootDrop = host.querySelector('#nx-bm-root-drop');
      if (rootDrop) {
        rootDrop.addEventListener('dragover', (e) => { if (dragPayload) { e.preventDefault(); rootDrop.classList.add('drag-over'); } });
        rootDrop.addEventListener('dragleave', () => rootDrop.classList.remove('drag-over'));
        rootDrop.addEventListener('drop', async (e) => {
          if (!dragPayload) return;
          e.preventDefault();
          rootDrop.classList.remove('drag-over');
          const payload = dragPayload;
          dragPayload = null;
          if (payload.type === 'folder') await sync.moveFolder(payload.id, null);
          else if (payload.type === 'link') await sync.moveSearch(payload.id, 'default');
          else if (payload.type === 'equipment') await sync.moveItem(payload.id, 'default');
        });
      }

      // Cloud Sync bindings if expanded
      if (this.favSyncOpen) {
        const persistSyncCfg = async () => {
          const provider = host.querySelector('#nx-sync-provider').value;
          const next = { provider };
          if (provider === 'gist') {
            next.gistToken = host.querySelector('#nx-gist-token')?.value.trim() || '';
            next.gistId = host.querySelector('#nx-gist-id')?.value.trim() || '';
          } else {
            next.webdavUrl = host.querySelector('#nx-dav-url')?.value.trim() || '';
            next.webdavPath = host.querySelector('#nx-dav-path')?.value.trim() || 'poe2-nexus-bookmarks.json';
            next.webdavUser = host.querySelector('#nx-dav-user')?.value.trim() || '';
            next.webdavPass = host.querySelector('#nx-dav-pass')?.value || '';
          }
          await sync.saveSyncConfig(next);
        };
        host.querySelector('#nx-sync-provider')?.addEventListener('change', async (e) => {
          await sync.saveSyncConfig({ provider: e.target.value });
          this._renderFavPanel();
        });
        host.querySelector('#nx-sync-now')?.addEventListener('click', async () => {
          try {
            await persistSyncCfg();
            this.showToast('正在执行云端双向同步...');
            const res = await sync.syncNow();
            this.showToast(`同步成功 (${res.provider})，共 ${res.count} 条记录`);
            this._renderFavPanel();
          } catch (err) {
            this.showToast(String(err.message || err));
          }
        });
        host.querySelector('#nx-sync-test')?.addEventListener('click', async () => {
          try {
            await persistSyncCfg();
            this.showToast('正在测试 WebDAV 连接...');
            const res = await sync.testWebDav();
            this.showToast(res.message);
          } catch (err) {
            this.showToast(String(err.message || err));
          }
        });
        host.querySelector('#nx-export-json')?.addEventListener('click', () => {
          const blob = new Blob([sync.exportJson()], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `poe2-nexus-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
        });
        const impFile = host.querySelector('#nx-import-file');
        host.querySelector('#nx-import-json')?.addEventListener('click', () => impFile?.click());
        impFile?.addEventListener('change', async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            await sync.importJson(await file.text());
            this.showToast('已成功导入并合并收藏数据');
          } catch (err) {
            this.showToast(`导入失败: ${err.message}`);
          }
        });
      }
    }

    // ==================== TAB 5: HOT UPDATE & DEV SELF-UPDATER ====================
    _renderUpdateTab(body) {
      const settings = window.NexusMain.settings;
      const cfg = settings.updateConfig || {};
      const st = window.NexusHotUpdate.status;
      const ni = window.NexusHotUpdate.nativeInfo;
      const extAlive = isExtAlive();
      const localExtVer = extAlive ? (() => { try { return chrome.runtime.getManifest().version; } catch (_) { return CACHED_EXT_VER; } })() : CACHED_EXT_VER;
      const localDataVer = window.NexusI18nEngine.dataVersion;
      const extId = ni?.extId || (extAlive ? (() => { try { return chrome.runtime.id || CACHED_EXT_ID; } catch (_) { return CACHED_EXT_ID; } })() : CACHED_EXT_ID);
      const connected = Boolean(ni?.connected);
      const isNewerVersion = (a, b) => {
        const pa = String(a || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
        const pb = String(b || '0').replace(/^v/i, '').split('.').map((x) => parseInt(x, 10) || 0);
        const len = Math.max(pa.length, pb.length);
        for (let i = 0; i < len; i++) {
          if ((pa[i] || 0) > (pb[i] || 0)) return true;
          if ((pa[i] || 0) < (pb[i] || 0)) return false;
        }
        return false;
      };
      const extOutdated = Boolean(st && !st.error && st.remoteExtVersion && isNewerVersion(st.remoteExtVersion, localExtVer));
      const dataOutdated = Boolean(st && !st.error && st.remoteDataVersion && isNewerVersion(st.remoteDataVersion, localDataVer));
      const hasUpdates = extOutdated || dataOutdated;
      const updateBoth = Boolean(cfg.updateBoth);
      const checkedAtText = st?.checkedAt ? new Date(st.checkedAt).toLocaleTimeString('zh-CN', { hour12: false }) : '';
      const topDataTarget = dataOutdated && (updateBoth || !extOutdated);
      let topSyncLabel = '';
      if (extOutdated && topDataTarget) {
        topSyncLabel = connected
          ? `🔄 同时更新插件 v${st.remoteExtVersion} 与词库 ${st.remoteDataVersion}`
          : `⬇ 热更词库 ${st.remoteDataVersion} 并下载插件 v${st.remoteExtVersion}`;
      } else if (extOutdated) {
        topSyncLabel = connected
          ? `🚀 更新插件至 v${st.remoteExtVersion} 并自动重载`
          : `⬇ 下载插件 v${st.remoteExtVersion} 安装包`;
      } else if (topDataTarget) {
        topSyncLabel = `⚡ 热更词库至 ${st.remoteDataVersion}`;
      }
      const statusText = st?.error ? '检查失败' : (!st?.checkedAt ? '未检查' : (hasUpdates ? '有更新' : '最新'));
      const statusColor = st?.error ? '#fda4af' : (hasUpdates ? 'var(--gold)' : 'var(--emerald)');
      const nativeBtnLabel = updateBoth && dataOutdated ? '🚀 同时更新版本与词库并自动重载' : '🚀 立即整包更新并自动重载';
      const dataBtnLabel = updateBoth && extOutdated ? '⚡ 同时热更词库并更新插件版本' : '⚡ 词库/汉化零重启热更新 (写入 IndexedDB)';
      const zipBtnLabel = updateBoth && dataOutdated ? '⬇ 同时热更词库并下载最新插件包 (.zip)' : '⬇ 手动下载最新插件安装包 (.zip)';
      const syncHint = updateBoth
        ? (connected
          ? '已勾选：会先热更词库，再整包更新插件并自动重载。'
          : '已勾选：会先热更词库，再下载新版 ZIP；未连接本地助手时需手动解压覆盖并重新加载。')
        : (extOutdated && dataOutdated
          ? '当前未勾选：顶部主按钮只更新插件版本；勾选后可一次同时更新插件与词库，也可在下方分别操作。'
          : '勾选后，下一次更新会同时处理可用的插件版本和词库更新。');

      body.innerHTML = `
        ${!extAlive ? '<div class="section-card" style="border-color:rgba(245,158,11,0.6);color:#fcd34d;font-size:12px;">⚠ 检测到扩展刚刚重载或更新，请按 <strong>F5</strong> 刷新当前市集页面以恢复连接。</div>' : ''}
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">v${escHtml(localExtVer)}</div><div class="kpi-lbl">当前插件</div>${extOutdated ? `<div class="kpi-target">最新 v${escHtml(st.remoteExtVersion)}</div>` : ''}</div>
          <div class="kpi-box"><div class="kpi-val" style="font-size:12px;">${escHtml(localDataVer)}</div><div class="kpi-lbl">当前词库</div>${dataOutdated ? `<div class="kpi-target">最新 ${escHtml(st.remoteDataVersion)}</div>` : ''}</div>
          <div class="kpi-box"><div class="kpi-val" style="color:${statusColor}">${statusText}</div><div class="kpi-lbl">更新状态</div></div>
        </div>

        <div class="section-card" id="nx-upd-version-card" style="border-color:${hasUpdates ? 'rgba(245,158,11,0.48)' : 'var(--border-dim)'};">
          <div class="section-title"><span>版本与词库更新</span><span class="muted">${checkedAtText ? `检查于 ${escHtml(checkedAtText)}` : '尚未检查'}</span></div>
          <div class="col-flex">
            ${st?.error ? `<div class="muted" style="color:#fca5a5;">检查失败：${escHtml(st.error)}</div>` : (st ? `
              <div class="muted">插件：当前 <strong>v${escHtml(localExtVer)}</strong>${extOutdated ? ` → 需要更新的最新版本 <strong style="color:#fbbf24;">v${escHtml(st.remoteExtVersion)}</strong>` : '（已是最新）'}</div>
              <div class="muted">词库：当前 <strong>${escHtml(localDataVer)}</strong>${dataOutdated ? ` → 需要更新的最新版本 <strong style="color:#fbbf24;">${escHtml(st.remoteDataVersion)}</strong>` : '（已是最新）'}</div>
            ` : '<div class="muted">点击下方「立即检查更新」，获取最新的插件版本号与词库版本号。</div>')}
            <label class="chk-row" style="font-size:11.5px;" title="勾选后，更新操作会同时处理插件版本与词库">
              <input type="checkbox" id="nx-upd-both" ${updateBoth ? 'checked' : ''} />
              <span><strong>同时更新插件版本和词库</strong>（一个勾选，一起完成）</span>
            </label>
            ${topSyncLabel ? `<button class="btn primary" id="nx-upd-sync">${escHtml(topSyncLabel)}</button>` : ''}
            <div class="muted" id="nx-upd-sync-hint">${escHtml(syncHint)}</div>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title">
            <span>开发者模式整包自更新（免管理员）</span>
            ${connected
              ? '<span class="nx-badge-ok">✓ 本地助手已连接</span>'
              : '<span class="nx-badge-warn">⚪ 未注册本地助手</span>'}
          </div>
          <div class="col-flex">
            <div class="row-flex" style="align-items:center;justify-content:space-between;background:rgba(15,23,42,0.7);padding:5px 8px;border-radius:7px;border:1px solid rgba(148,163,184,0.18);">
              <span class="muted" style="font-family:var(--mono);font-size:10.5px;overflow:hidden;text-overflow:ellipsis;">ID: ${escHtml(extId)}</span>
              <button class="btn" id="nx-copy-extid" style="padding:2px 7px;font-size:10.5px;">📋 复制 ID</button>
            </div>
            ${connected ? `
              <div class="muted">本地目录：<code style="font-family:var(--mono);color:#38bdf8;">${escHtml(ni.extDir || '')}</code></div>
              <label class="chk-row" style="font-size:11.5px;">
                <input type="checkbox" id="nx-auto-self-upd" ${cfg.autoSelfUpdate ? 'checked' : ''} />
                <span>后台检测到新版本时自动覆盖更新并重载扩展</span>
              </label>
              <button class="btn primary" id="nx-run-native-upd">${escHtml(nativeBtnLabel)}</button>
            ` : `
              <div class="muted">
                首次启用只需注册一次当前用户（HKCU，无需管理员权限，自动识别无需手填）：<br/>
                方式 A：双击插件目录内 <code>native-updater\\install_updater.bat</code>（自动读取扩展 ID）；<br/>
                方式 B：点击下方下载一键注册脚本并运行（自动读取插件本地目录）。
              </div>
              <div class="row-flex">
                <button class="btn gold" id="nx-dl-updater-setup" style="flex:1.3;">⬇ 下载一键注册脚本 (.bat)</button>
                <button class="btn primary" id="nx-ping-native" style="flex:1;">🔄 重新检测</button>
              </div>
            `}
            <div class="muted" id="nx-native-log"></div>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>热更新源配置 (GitHub / 自定义链接)</span></div>
          <div class="col-flex">
            <select class="select" id="nx-upd-src">
              <option value="github" ${cfg.sourceType !== 'custom' ? 'selected' : ''}>GitHub 仓库 (自动兼容 manifest / Releases)</option>
              <option value="custom" ${cfg.sourceType === 'custom' ? 'selected' : ''}>自定义 JSON 链接 (任意直链/CDN)</option>
            </select>
            ${cfg.sourceType !== 'custom' ? `
              <input class="input" id="nx-upd-repo" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.githubRepo || 'gcorance/poe2-nexus-trade')}" placeholder="GitHub 仓库，例如: gcorance/poe2-nexus-trade" />
              <input class="input" id="nx-upd-branch" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.githubBranch || 'main')}" placeholder="分支名，默认 main" />
            ` : `
              <input class="input" id="nx-upd-custom" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.customManifestUrl || '')}" placeholder="https://example.com/update-manifest.json" />
            `}
            <div class="row-flex">
              <button class="btn" id="nx-save-upd-cfg" style="flex:1;">保存更新源</button>
              <button class="btn primary" id="nx-check-upd" style="flex:1;">立即检查更新</button>
            </div>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>词库热更与手动包操作</span></div>
          <div class="col-flex">
            <button class="btn primary" id="nx-apply-data-upd">${escHtml(dataBtnLabel)}</button>
            <button class="btn gold" id="nx-dl-ext-upd">${escHtml(zipBtnLabel)}</button>
            <button class="btn danger" id="nx-rollback-data">↩ 回滚至插件内置离线词库</button>
            <div class="muted" id="nx-upd-log">
              ${st?.error ? `错误: ${escHtml(st.error)}` : (st ? `来源: ${escHtml(st.resolvedFrom || 'GitHub')} | 当前词库: ${escHtml(localDataVer)} | 最新词库: ${escHtml(st.remoteDataVersion)} | 最新插件: v${escHtml(st.remoteExtVersion)} ${st.changelog ? '<br/>更新日志: ' + escHtml(st.changelog) : ''}` : '配置好 GitHub 仓库或自定义链接后，即可一键检查并热更新。')}
            </div>
          </div>
        </div>

        <div class="reward-card">
          <div class="reward-title">☕ 赞赏支持</div>
          <div class="reward-sub">你觉得好用就请我喝杯咖啡</div>
          <div class="reward-qr-wrap">
            <img src="${escHtml(extAlive ? (() => { try { return chrome.runtime.getURL('icons/wechat-reward-code.png'); } catch (_) { return CACHED_REWARD_QR; } })() : CACHED_REWARD_QR)}" alt="微信赞赏码" />
          </div>
        </div>
      `;

      // Auto-ping native updater once when opening tab if not checked yet
      if (!ni) {
        window.NexusHotUpdate.pingNativeUpdater().then(() => {
          if (this.activeTab === 'update') this.renderTab();
        }).catch(() => {});
      }

      body.querySelector('#nx-copy-extid').addEventListener('click', () => {
        navigator.clipboard?.writeText(extId).catch(() => {});
        this.showToast('已复制当前扩展 ID');
      });

      const persistUpdCfg = async () => {
        const srcVal = body.querySelector('#nx-upd-src').value;
        settings.updateConfig.sourceType = srcVal;
        if (srcVal === 'github') {
          settings.updateConfig.githubRepo = body.querySelector('#nx-upd-repo')?.value.trim() || '';
          settings.updateConfig.githubBranch = body.querySelector('#nx-upd-branch')?.value.trim() || 'main';
        } else {
          settings.updateConfig.customManifestUrl = body.querySelector('#nx-upd-custom')?.value.trim() || '';
        }
        const autoChk = body.querySelector('#nx-auto-self-upd');
        if (autoChk) settings.updateConfig.autoSelfUpdate = autoChk.checked;
        const bothChk = body.querySelector('#nx-upd-both');
        if (bothChk) settings.updateConfig.updateBoth = bothChk.checked;
        await window.NexusMain.saveSettings();
        try { if (isExtAlive()) chrome.runtime.sendMessage({ action: 'NEXUS_REFRESH_ALARM' }); } catch (_) {}
      };

      const bothChk = body.querySelector('#nx-upd-both');
      if (bothChk) {
        bothChk.addEventListener('change', async () => {
          await persistUpdCfg();
          this.showToast(bothChk.checked ? '已开启：更新时同时更新插件版本和词库' : '已关闭同时更新，更新按钮只执行各自操作');
          this.renderTab();
        });
      }

      const autoChk = body.querySelector('#nx-auto-self-upd');
      if (autoChk) {
        autoChk.addEventListener('change', async () => {
          await persistUpdCfg();
          this.showToast(autoChk.checked ? '已开启后台自动整包更新' : '已切换为手动触发整包更新');
        });
      }

      const runUpdateFlow = async (mode) => {
        if (this.updateBusy) {
          this.showToast('正在执行更新，请稍候...');
          return;
        }
        this.updateBusy = true;
        let dataDone = false;
        let reloadScheduled = false;
        const log = body.querySelector('#nx-upd-log');
        const nlog = body.querySelector('#nx-native-log');
        const setLog = (text) => { if (log) log.textContent = text; };
        try {
          await persistUpdCfg();
          setLog('正在检查最新插件版本与词库版本...');
          const status = await window.NexusHotUpdate.checkUpdates();
          if (status?.error) throw new Error(status.error);
          const extOut = Boolean(status?.hasExtUpdate);
          const dataOut = Boolean(status?.hasDataUpdate);
          const updateAll = Boolean(settings.updateConfig.updateBoth);
          if (mode === 'sync' && !extOut && !dataOut) {
            setLog('当前插件版本与词库均为最新，无需更新。');
            this.showToast('当前插件版本与词库均为最新');
            return;
          }

          let doData = false;
          let doExt = false;
          if (mode === 'sync') {
            doExt = extOut;
            doData = dataOut && (updateAll || !extOut);
          } else if (mode === 'data') {
            doData = true;
            doExt = updateAll && extOut;
          } else {
            doExt = true;
            doData = updateAll && dataOut;
          }

          let nativeConnected = false;
          if (mode === 'native' || (doExt && mode !== 'zip')) {
            try {
              const info = await window.NexusHotUpdate.pingNativeUpdater();
              nativeConnected = Boolean(info?.connected);
            } catch (_) { nativeConnected = false; }
            if (mode === 'native' && !nativeConnected) {
              throw new Error('本地自更新助手未连接，无法整包更新；请重新检测或改用手动 ZIP');
            }
          }

          if (doData) {
            setLog(dataOut ? '步骤 1/2：正在热更词库...' : '正在重新拉取词库文件...');
            const res = await window.NexusHotUpdate.applyDataHotUpdate((m) => { if (log) log.textContent = m; });
            if (!res || !res.ok) throw new Error('词库热更新没有完成');
            dataDone = true;
            if (nlog) nlog.textContent = `词库已热更新至 ${res.version || window.NexusI18nEngine.dataVersion}`;
          }

          if (doExt) {
            if (dataDone && status.remoteExtVersion) {
              await window.NexusI18nEngine.preservePatchesForExtension(status.remoteExtVersion);
            }
            if (nativeConnected) {
              if (nlog) nlog.textContent = dataDone ? '词库已完成，正在下载并安装最新插件...' : '正在下载最新版本并覆盖解压目录...';
              setLog(dataDone ? '词库已更新，正在整包更新插件并准备自动重载...' : '正在下载最新版本并准备自动重载...');
              reloadScheduled = true;
              const res = await window.NexusHotUpdate.runNativeSelfUpdate();
              if (nlog) nlog.textContent = `更新完成 (v${res.version})，扩展正在自动重载，请稍后刷新市集页！`;
              setLog(dataDone
                ? `词库已更新，插件 v${res.version} 正在自动重载。`
                : `插件 v${res.version} 已更新，正在自动重载。`);
              this.showToast(dataDone ? '插件与词库已同时更新，正在重载扩展...' : '整包更新完成，正在重载扩展...');
              return;
            }
            await window.NexusHotUpdate.downloadExtensionPackage();
            if (nlog) nlog.textContent = dataDone ? '词库已热更新，新版插件包已开始下载。' : '最新插件包已开始下载。';
            setLog(dataDone
              ? `词库已热更新至 ${status.remoteDataVersion}，并开始下载插件 v${status.remoteExtVersion} 安装包；解压覆盖并重新加载扩展即可。`
              : `已开始下载插件 v${status.remoteExtVersion} 安装包；解压覆盖并重新加载扩展即可。`);
            this.showToast(dataDone ? '已同时热更词库并下载最新插件包' : '已开始下载最新插件包');
          } else if (dataDone) {
            setLog(`词库热更新完成，当前词库 ${window.NexusI18nEngine.dataVersion}。`);
            this.showToast(`词库热更新完成 (${window.NexusI18nEngine.dataVersion})`);
          }
        } catch (err) {
          const msg = `${dataDone ? '词库已更新，但插件更新失败：' : '更新失败：'}${String(err?.message || err)}`;
          if (log) log.textContent = msg;
          if (nlog) nlog.textContent = msg;
          this.showToast(msg);
        } finally {
          this.updateBusy = false;
          if (!reloadScheduled && isExtAlive() && this.drawerOpen && this.activeTab === 'update') this.renderTab();
        }
      };

      body.querySelector('#nx-upd-sync')?.addEventListener('click', () => runUpdateFlow('sync'));
      body.querySelector('#nx-run-native-upd')?.addEventListener('click', () => runUpdateFlow('native'));

      const dlSetupBtn = body.querySelector('#nx-dl-updater-setup');
      if (dlSetupBtn) {
        dlSetupBtn.addEventListener('click', async () => {
          try {
            const res = await window.NexusHotUpdate.downloadUpdaterSetup();
            this.showToast(`已生成 ${res.filename}，双击运行即可完成注册`);
          } catch (err) {
            this.showToast(String(err.message || err));
          }
        });
      }

      const pingBtn = body.querySelector('#nx-ping-native');
      if (pingBtn) {
        pingBtn.addEventListener('click', async () => {
          const info = await window.NexusHotUpdate.pingNativeUpdater();
          this.showToast(info.connected ? '本地自更新助手连接成功！' : '尚未检测到本地助手，请先运行注册脚本');
          this.renderTab();
        });
      }

      body.querySelector('#nx-upd-src').addEventListener('change', async (e) => {
        settings.updateConfig.sourceType = e.target.value;
        await window.NexusMain.saveSettings();
        this.renderTab();
      });

      body.querySelector('#nx-save-upd-cfg').addEventListener('click', async () => { await persistUpdCfg(); this.showToast('热更新源已保存'); });
      body.querySelector('#nx-check-upd').addEventListener('click', async () => {
        if (this.updateBusy) { this.showToast('正在执行更新，请稍候...'); return; }
        const log = body.querySelector('#nx-upd-log');
        try {
          await persistUpdCfg();
          if (log) log.textContent = '正在连接更新源...';
          const res = await window.NexusHotUpdate.checkUpdates();
          this.showToast(res.error ? `检查失败: ${res.error}` : '检查完成');
          this.renderTab();
        } catch (err) {
          if (log) log.textContent = String(err.message || err);
        }
      });
      body.querySelector('#nx-apply-data-upd').addEventListener('click', () => runUpdateFlow('data'));
      body.querySelector('#nx-dl-ext-upd').addEventListener('click', () => runUpdateFlow('zip'));
      body.querySelector('#nx-rollback-data').addEventListener('click', async () => {
        if (this.updateBusy) { this.showToast('正在执行更新，请稍候...'); return; }
        await window.NexusHotUpdate.rollbackDataPatches();
        this.showToast('已回滚至内置离线词库');
        try { await window.NexusHotUpdate.checkUpdates(); } catch (_) {}
        this.renderTab();
      });
    }

    renderItemCardBar(rowEl, entry, view, sellerInfo) {
      if (!rowEl || !view) return;
      const old = rowEl.querySelector('.nexus-card-bar');
      if (old) old.remove();

      const targetHost = rowEl.querySelector('.middle') || rowEl.querySelector('.itemBoxContent') || rowEl;
      const bar = document.createElement('div');
      bar.className = 'nexus-card-bar';
      const calc = window.NexusCalcEngine;
      const prefix = calc.excludeSockets ? '净' : '';

      const pills = [];
      if (view.isWeapon) {
        pills.push(`<span class="nexus-pill gold">${prefix}DPS ${view.totalDps}</span>`);
        if (view.pDps > 0) pills.push(`<span class="nexus-pill">物理 ${view.pDps}</span>`);
        if (view.eDps > 0) pills.push(`<span class="nexus-pill indigo">元素 ${view.eDps}</span>`);
        pills.push(`<span class="nexus-pill">${prefix}DPH ${view.totalDph}</span>`);
      }
      if (view.isArmour) {
        if (view.es > 0) pills.push(`<span class="nexus-pill">${prefix}盾 ${view.es}</span>`);
        if (view.evasion > 0) pills.push(`<span class="nexus-pill emerald">${prefix}闪 ${view.evasion}</span>`);
        if (view.armour > 0) pills.push(`<span class="nexus-pill gold">${prefix}甲 ${view.armour}</span>`);
      }
      if (view.totalEleRes > 0 || view.chaosRes > 0) {
        pills.push(`<span class="nexus-pill emerald">${prefix}元素抗 ${view.totalEleRes}%${view.chaosRes ? ` / 混${view.chaosRes}%` : ''}</span>`);
      }
      if (view.hasRunes && calc.excludeSockets) {
        pills.push(`<span class="nexus-pill rose">已去镶嵌×${Math.max(1, view.socketedCount)}</span>`);
      }
      if (sellerInfo && sellerInfo.count >= 2) {
        pills.push(`<span class="nexus-pill gold">同卖家×${sellerInfo.count}</span>`);
      }

      bar.innerHTML = `
        ${pills.join('')}
        <span class="nexus-card-act">
          <button class="nexus-mini-btn" data-nx-act="pick">⚡词条</button>
        </span>
      `;

      bar.querySelector('[data-nx-act="pick"]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.openItemAffixPicker(entry);
      });

      targetHost.appendChild(bar);
    }
  }

  window.NexusHudUI = new HudUI();
})();
