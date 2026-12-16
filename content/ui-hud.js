/**
 * POE2 Nexus Trade - Cyber-Obsidian Sci-Fi Shadow DOM HUD & Command Drawer (v1.1.2)
 * Fixes:
 *  - Tablet / Waystone / Jewel dedicated pools & subclass tabs
 *  - Context-aware smart sort options + 2 checkboxes (excludeSockets / normalizeQ20)
 *  - Zero input flash in Favorites/Sync tab (CSS -webkit-text-security instead of type="password")
 */
(() => {
  'use strict';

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
      grid-template-columns: repeat(6, minmax(0, 1fr));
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
      this.selectedCategory = '';
      this.selectedSection = '';
      this.selectedBaseEn = '';
      this.eqGridCollapsed = false;
      this.affixQuery = '';
      this.uniqueQuery = '';
      this.uniqueCat = 'all';
      this.pickedStatIds = new Set();
      this.extractedItemMods = null;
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
      document.documentElement.appendChild(this.host);

      this._bindShellEvents();
      this.renderTab();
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
            <button class="tab-btn" data-tab="fav">收藏同步</button>
            <button class="tab-btn" data-tab="update">热更新</button>
          </div>
          <div class="drawer-body" id="nx-body"></div>
        </div>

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
      window.addEventListener('resize', () => {
        if (drawer.style.left) {
          const rect = drawer.getBoundingClientRect();
          applyDrawerPos(rect.left, rect.top);
        }
      });
    }

    openDrawer(tab) {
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
      this.toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
    }

    updateDupCounter(count) {
      const el = this.shadow?.querySelector('#nx-dup-cnt');
      if (el) el.textContent = String(count || 0);
      if (this.drawerOpen && this.activeTab === 'seller') this.renderTab();
    }

    openItemAffixPicker(entry) {
      if (!entry || !entry.item) return;
      const item = entry.item;
      const allMods = [
        ...(item.implicitMods || []).map((t) => ({ group: '基底', text: t })),
        ...(item.explicitMods || []).map((t) => ({ group: '外延', text: t })),
        ...(item.fracturedMods || []).map((t) => ({ group: '分裂', text: t })),
        ...(item.enchantMods || []).map((t) => ({ group: '附魔', text: t })),
        ...(item.desecratedMods || []).map((t) => ({ group: '渎灵', text: t }))
      ];
      this.extractedItemMods = {
        name: [item.name, item.typeLine].filter(Boolean).join(' '),
        mods: allMods.map((m) => ({ group: m.group, ...window.NexusI18nEngine.matchRolledMod(m.text) }))
      };
      this.openDrawer('affix');
    }

    renderTab() {
      const body = this.shadow?.querySelector('#nx-body');
      if (!body) return;
      if (this.activeTab === 'affix') this._renderAffixTab(body);
      else if (this.activeTab === 'unique') this._renderUniqueTab(body);
      else if (this.activeTab === 'calc') this._renderCalcTab(body);
      else if (this.activeTab === 'seller') this._renderSellerTab(body);
      else if (this.activeTab === 'fav') this._renderFavTab(body);
      else if (this.activeTab === 'update') this._renderUpdateTab(body);
    }

    // ==================== TAB 1: EQUIPMENT -> SECTIONED AFFIX PICKER ====================
    _renderAffixTab(body) {
      const i18n = window.NexusI18nEngine;
      const eqGroups = i18n.getEquipmentGroups();
      const sections = i18n.getSectionsForCategory(this.selectedCategory);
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

      let extractedHtml = '';
      if (this.extractedItemMods) {
        const rows = this.extractedItemMods.mods.map((m, idx) => `
          <div class="list-item">
            <div class="item-main">
              <div class="item-title"><span class="tag cyan">${m.group}</span> ${escHtml(m.localized)}</div>
              <div class="item-sub">${escHtml(m.en)}</div>
            </div>
            <input class="input min-input" type="number" autocomplete="off" data-ext-min="${idx}" value="${m.value !== '' ? Math.floor(m.value * 0.85) : ''}" placeholder="Min">
            <button class="btn sm" data-ext-add="${idx}" ${m.statId ? '' : 'disabled'}>+必中</button>
          </div>
        `).join('');
        extractedHtml = `
          <div class="section-card">
            <div class="section-title">
              <span>⚡ 已提取物品词条: ${escHtml(this.extractedItemMods.name)}</span>
              <button class="btn sm danger" id="nx-clear-ext">清除</button>
            </div>
            ${rows}
            <div class="row-flex" style="margin-top:8px;">
              <button class="btn primary" id="nx-add-all-ext" style="flex:1;">一键全部填入搜索</button>
              <button class="btn gold" id="nx-run-search">立即搜索</button>
            </div>
          </div>
        `;
      }

      const eqGridHtml = eqGroups.map((g) => `
        <div class="eq-group-lbl">${escHtml(g.label)}</div>
        <div class="eq-grid">
          ${g.items.map((it) => `
            <button class="eq-chip ${this.selectedCategory === it.id ? 'active' : ''}" data-eq-cat="${escHtml(it.id)}" title="${escHtml(it.label)} (${it.count}词条)">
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

      body.innerHTML = `
        ${uniqueModsHtml}
        ${extractedHtml}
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
            <span>② 按装备筛选词条 (支持简/繁/英)</span>
            <button class="btn sm gold" id="nx-trigger-search-2">⚡ 立即搜索</button>
          </div>
          <input class="input" id="nx-affix-q" autocomplete="off" spellcheck="false" value="${escHtml(this.affixQuery)}" placeholder="搜索当前装备词条，如: 火焰抗性 / life / 精魂 / 攻速..." />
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
          this.eqGridCollapsed = true;
          window.NexusMain.sendBridge('SET_CATEGORY', { category: cat });
          const totalPool = (i18n.classesData[cat]?.all || []).length;
          this.showToast(`已加载「${btn.textContent.trim()}」专用词库 (${totalPool} 条词缀)`);
          this.renderTab();
        });
      });

      body.querySelector('#nx-base-sel')?.addEventListener('change', (e) => {
        this.selectedBaseEn = e.target.value;
        window.NexusMain.sendBridge('SET_BASE_TYPE', { baseEn: this.selectedBaseEn });
        this.showToast(this.selectedBaseEn ? `已限定底材: ${this.selectedBaseEn}` : '已取消底材限定');
      });

      body.querySelector('#nx-sect-bar')?.addEventListener('click', (e) => {
        const pill = e.target.closest('button[data-sect]');
        if (!pill) return;
        this.selectedSection = pill.getAttribute('data-sect');
        body.querySelectorAll('#nx-sect-bar .sect-pill').forEach((p) => p.classList.toggle('active', p === pill));
        this._renderAffixListOnly(body);
      });

      body.querySelector('#nx-affix-q')?.addEventListener('input', (e) => {
        this.affixQuery = e.target.value;
        this._renderAffixListOnly(body);
      });

      body.querySelector('#nx-trigger-search-2')?.addEventListener('click', () => window.NexusMain.sendBridge('TRIGGER_SEARCH', {}));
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
                addBtn.textContent = '+必中';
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

      body.querySelector('#nx-clear-ext')?.addEventListener('click', () => { this.extractedItemMods = null; this.renderTab(); });
      body.querySelector('#nx-run-search')?.addEventListener('click', () => window.NexusMain.sendBridge('TRIGGER_SEARCH', {}));

      body.querySelector('#nx-add-all-ext')?.addEventListener('click', () => {
        const stats = [];
        this.extractedItemMods.mods.forEach((m, idx) => {
          if (!m.statId) return;
          const minVal = body.querySelector(`input[data-ext-min="${idx}"]`)?.value;
          stats.push({ statId: m.statId, min: minVal, groupType: 'and' });
          this.pickedStatIds.add(m.statId);
        });
        window.NexusMain.sendBridge('ADD_STATS_BATCH', { stats });
        this.showToast(`已批量填入 ${stats.length} 条词缀`);
      });

      body.addEventListener('click', (e) => {
        const extBtn = e.target.closest('button[data-ext-add]');
        if (extBtn) {
          const idx = Number(extBtn.getAttribute('data-ext-add'));
          const m = this.extractedItemMods?.mods[idx];
          if (m?.statId) {
            const minVal = body.querySelector(`input[data-ext-min="${idx}"]`)?.value;
            window.NexusMain.sendBridge('ADD_STAT', { statId: m.statId, min: minVal });
            this.pickedStatIds.add(m.statId);
            this.showToast(`已填入必中: ${m.localized}`);
          }
          return;
        }
        const addBtn = e.target.closest('button[data-affix-add]');
        if (addBtn) {
          const statId = addBtn.getAttribute('data-affix-add');
          const minVal = body.querySelector(`input[data-affix-min="${CSS.escape(statId)}"]`)?.value;
          window.NexusMain.sendBridge('ADD_STAT', { statId, min: minVal });
          this.pickedStatIds.add(statId);
          addBtn.closest('.list-item')?.classList.add('picked');
          this.showToast('已加入「必中 (AND)」词条组');
          return;
        }
        const notBtn = e.target.closest('button[data-affix-not]');
        if (notBtn) {
          const statId = notBtn.getAttribute('data-affix-not');
          window.NexusMain.sendBridge('ADD_NOT_STAT', { statId });
          this.showToast('已加入「排除 (NOT)」词条组');
        }
      });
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
            <button class="btn sm" data-spj-add="${escHtml(it.id)}">${picked ? '✓已选' : '+必中'}</button>
            ${spjCfg.showCountBtn ? `<button class="btn sm" data-spj-cnt="${escHtml(it.id)}" title="加入任选(Count≥1)组">任选</button>` : ''}
            <button class="btn sm danger" data-spj-not="${escHtml(it.id)}">非</button>
          </div>
        `;
      }).join('');
    }

    _renderAffixListOnly(body) {
      const listEl = body.querySelector('#nx-affix-list');
      if (!listEl) return;
      const affixes = window.NexusI18nEngine.searchAffixes({
        category: this.selectedCategory,
        section: this.selectedSection,
        query: this.affixQuery,
        limit: 80
      });
      listEl.innerHTML = affixes.map((a) => `
        <div class="list-item ${this.pickedStatIds.has(a.id) ? 'picked' : ''}">
          <div class="item-main">
            <div class="item-title">${escHtml(a.label)}</div>
            <div class="item-sub">${escHtml(a.en)} ${a.tierMax ? `<span class="tag gold">T1: ${a.tierMax}</span>` : ''}</div>
          </div>
          <input class="input min-input" type="number" autocomplete="off" data-affix-min="${escHtml(a.id)}" placeholder="Min">
          <button class="btn sm" data-affix-add="${escHtml(a.id)}">+必中</button>
          <button class="btn sm danger" data-affix-not="${escHtml(a.id)}">非</button>
        </div>
      `).join('') || '<div class="muted">当前装备/分区下未匹配到词条，可切换「全部」分区或更换关键词。</div>';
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
    _renderCalcTab(body) {
      const calc = window.NexusCalcEngine;
      const opts = calc.getContextSortOptions();
      const allViews = Array.from(calc.metricsById.keys()).map((id) => calc.getActiveView(id)).filter(Boolean);
      const topDps = allViews.reduce((mx, x) => Math.max(mx, x.totalDps || 0), 0);
      const topRes = allViews.reduce((mx, x) => Math.max(mx, x.totalEleRes || 0), 0);
      const topDef = allViews.reduce((mx, x) => Math.max(mx, x.totalDef || 0), 0);

      const chips = opts.map((opt) => `
        <button class="sort-chip ${calc.activeSort === opt.key ? 'active' : ''}" data-sort="${opt.key}">
          ${escHtml(opt.label)}
        </button>
      `).join('');

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">${allViews.length}</div><div class="kpi-lbl">已解析物品</div></div>
          <div class="kpi-box"><div class="kpi-val">${topDps > 0 ? topDps.toFixed(0) : (topRes > 0 ? topRes + '%' : '-')}</div><div class="kpi-lbl">${topDps > 0 ? '最高DPS' : '最高元素抗'}</div></div>
          <div class="kpi-box"><div class="kpi-val">${topDef > 0 ? topDef : '-'}</div><div class="kpi-lbl">最高防御</div></div>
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
            已根据当前已加载的物品自动隐藏无关属性（例如搜索武器时不显示护甲/闪避/护盾排序）。
          </div>
        </div>
      `;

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

    // ==================== TAB 4: FAVORITES & SYNC (ZERO INPUT FLASH) ====================
    _renderFavTab(body) {
      const sync = window.NexusSyncEngine;
      const cfg = sync.syncConfig;
      const searches = sync.data.searches || [];
      const items = sync.data.items || [];

      const searchRows = searches.map((s) => `
        <div class="list-item">
          <div class="item-main">
            <div class="item-title"><a href="${escHtml(s.url)}" style="color:#67e8f9;text-decoration:none;">${escHtml(s.title)}</a></div>
            <div class="item-sub">${new Date(s.updatedAt).toLocaleString()}</div>
          </div>
          <button class="btn sm danger" data-del-search="${escHtml(s.id)}">删</button>
        </div>
      `).join('') || '<div class="muted">暂无收藏的搜索链接。</div>';

      const itemRows = items.map((x) => `
        <div class="list-item">
          <div class="item-main">
            <div class="item-title">${escHtml(x.name)} <span class="tag gold">${escHtml(x.priceText)}</span></div>
            <div class="item-sub">${x.metrics ? `DPS:${x.metrics.totalDps || '-'} | 元素抗:${x.metrics.totalEleRes || 0}%` : ''}</div>
          </div>
          <button class="btn sm danger" data-del-item="${escHtml(x.id)}">删</button>
        </div>
      `).join('') || '<div class="muted">点击搜索结果卡片上的「★ 收藏」即可收藏单件装备。</div>';

      body.innerHTML = `
        <div class="section-card">
          <div class="section-title"><span>收藏当前搜索</span></div>
          <div class="row-flex">
            <input class="input" id="nx-fav-title" type="text" autocomplete="off" spellcheck="false" placeholder="输入收藏名称（如：高ES头盔 / 毕业弓）" />
            <button class="btn primary" id="nx-save-cur-search">收藏</button>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title">
            <span>云端远程同步 (${cfg.provider === 'gist' ? 'GitHub Gist' : 'WebDAV'})</span>
            <button class="btn sm primary" id="nx-sync-now">立即同步</button>
          </div>
          <div class="col-flex">
            <select class="select" id="nx-sync-provider">
              <option value="gist" ${cfg.provider === 'gist' ? 'selected' : ''}>GitHub Gist 远程同步</option>
              <option value="webdav" ${cfg.provider === 'webdav' ? 'selected' : ''}>WebDAV 远程同步 (坚果云/Nextcloud)</option>
            </select>
            ${cfg.provider === 'gist' ? `
              <input class="input secret-input" id="nx-gist-token" type="text" autocomplete="off" spellcheck="false" data-lpignore="true" value="${escHtml(cfg.gistToken)}" placeholder="GitHub Token (需勾选 gist 权限)" />
              <input class="input" id="nx-gist-id" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.gistId)}" placeholder="Gist ID (留空则首次同步自动创建私有 Gist)" />
            ` : `
              <input class="input" id="nx-wd-url" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.webdavUrl)}" placeholder="WebDAV 目录地址" />
              <div class="row-flex">
                <input class="input" id="nx-wd-user" type="text" autocomplete="off" spellcheck="false" value="${escHtml(cfg.webdavUser)}" placeholder="账号" />
                <input class="input secret-input" id="nx-wd-pass" type="text" autocomplete="off" spellcheck="false" data-lpignore="true" value="${escHtml(cfg.webdavPass)}" placeholder="应用密码" />
              </div>
            `}
            <div class="row-flex">
              <button class="btn" id="nx-save-sync-cfg" style="flex:1;">保存同步配置</button>
              <button class="btn" id="nx-export-fav">导出JSON</button>
            </div>
            <div class="muted">${cfg.lastSyncAt ? `上次同步: ${new Date(cfg.lastSyncAt).toLocaleString()}` : '尚未执行过远程同步'}</div>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>已收藏搜索 (${searches.length})</span></div>
          ${searchRows}
        </div>
        <div class="section-card">
          <div class="section-title"><span>已收藏装备 (${items.length})</span></div>
          ${itemRows}
        </div>
      `;

      body.querySelector('#nx-save-cur-search').addEventListener('click', async () => {
        const title = body.querySelector('#nx-fav-title').value.trim() || `POE2搜索 ${new Date().toLocaleTimeString()}`;
        await sync.saveSearch({ title, url: window.location.href });
        this.showToast(`已收藏搜索: ${title}`);
        this.renderTab();
      });

      body.querySelector('#nx-sync-provider').addEventListener('change', async (e) => {
        await sync.saveSyncConfig({ provider: e.target.value });
        this.renderTab();
      });

      const readSyncInputs = () => {
        const provider = body.querySelector('#nx-sync-provider').value;
        if (provider === 'gist') {
          return {
            provider,
            gistToken: body.querySelector('#nx-gist-token')?.value.trim() || '',
            gistId: body.querySelector('#nx-gist-id')?.value.trim() || ''
          };
        }
        return {
          provider,
          webdavUrl: body.querySelector('#nx-wd-url')?.value.trim() || '',
          webdavUser: body.querySelector('#nx-wd-user')?.value.trim() || '',
          webdavPass: body.querySelector('#nx-wd-pass')?.value || ''
        };
      };

      body.querySelector('#nx-save-sync-cfg').addEventListener('click', async () => {
        await sync.saveSyncConfig(readSyncInputs());
        this.showToast('远程同步配置已保存');
      });

      body.querySelector('#nx-sync-now').addEventListener('click', async () => {
        try {
          await sync.saveSyncConfig(readSyncInputs());
          this.showToast('正在执行云端三向合并同步...');
          const res = await sync.syncNow();
          this.showToast(`同步成功！共 ${res.count} 条收藏`);
          this.renderTab();
        } catch (err) {
          this.showToast(String(err.message || err));
        }
      });

      body.querySelector('#nx-export-fav').addEventListener('click', () => {
        const blob = new Blob([sync.exportJson()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `poe2-nexus-favorites-${Date.now()}.json`;
        a.click();
        this.showToast('已导出收藏 JSON');
      });

      body.addEventListener('click', async (e) => {
        const ds = e.target.closest('button[data-del-search]');
        if (ds) { await sync.deleteSearch(ds.getAttribute('data-del-search')); this.renderTab(); }
        const di = e.target.closest('button[data-del-item]');
        if (di) { await sync.deleteItem(di.getAttribute('data-del-item')); this.renderTab(); }
      });
    }

    // ==================== TAB 5: HOT UPDATE & DEV SELF-UPDATER ====================
    _renderUpdateTab(body) {
      const settings = window.NexusMain.settings;
      const cfg = settings.updateConfig || {};
      const st = window.NexusHotUpdate.status;
      const ni = window.NexusHotUpdate.nativeInfo;
      const localExtVer = chrome.runtime.getManifest().version;
      const localDataVer = window.NexusI18nEngine.dataVersion;
      const extId = ni?.extId || chrome.runtime.id || '';
      const connected = Boolean(ni?.connected);

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">v${escHtml(localExtVer)}</div><div class="kpi-lbl">插件版本</div></div>
          <div class="kpi-box"><div class="kpi-val" style="font-size:12px;">${escHtml(localDataVer)}</div><div class="kpi-lbl">词库版本</div></div>
          <div class="kpi-box"><div class="kpi-val" style="color:${st?.hasDataUpdate || st?.hasExtUpdate ? 'var(--gold)' : 'var(--emerald)'}">${st?.hasDataUpdate || st?.hasExtUpdate ? '有更新' : '最新'}</div><div class="kpi-lbl">状态</div></div>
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
              <button class="btn primary" id="nx-run-native-upd">🚀 立即整包更新并自动重载</button>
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
            <button class="btn primary" id="nx-apply-data-upd">⚡ 词库/汉化零重启热更新 (写入 IndexedDB)</button>
            <button class="btn gold" id="nx-dl-ext-upd">⬇ 手动下载最新插件安装包 (.zip)</button>
            <button class="btn danger" id="nx-rollback-data">↩ 回滚至插件内置离线词库</button>
            <div class="muted" id="nx-upd-log">
              ${st?.error ? `错误: ${escHtml(st.error)}` : (st ? `来源: ${escHtml(st.resolvedFrom || 'GitHub')} | 远程词库: ${escHtml(st.remoteDataVersion)} | 远程插件: v${escHtml(st.remoteExtVersion)} ${st.changelog ? '<br/>更新日志: ' + escHtml(st.changelog) : ''}` : '配置好 GitHub 仓库或自定义链接后，即可一键检查并热更新。')}
            </div>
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
        await window.NexusMain.saveSettings();
        chrome.runtime.sendMessage({ action: 'NEXUS_REFRESH_ALARM' });
      };

      const autoChk = body.querySelector('#nx-auto-self-upd');
      if (autoChk) {
        autoChk.addEventListener('change', async () => {
          await persistUpdCfg();
          this.showToast(autoChk.checked ? '已开启后台自动整包更新' : '已切换为手动触发整包更新');
        });
      }

      const runBtn = body.querySelector('#nx-run-native-upd');
      if (runBtn) {
        runBtn.addEventListener('click', async () => {
          const nlog = body.querySelector('#nx-native-log');
          try {
            await persistUpdCfg();
            if (nlog) nlog.textContent = '正在下载最新版本并覆盖解压目录...';
            const res = await window.NexusHotUpdate.runNativeSelfUpdate();
            if (nlog) nlog.textContent = `更新完成 (v${res.version})，扩展正在自动重载，请稍后刷新市集页！`;
            this.showToast('整包更新完成，正在重载扩展...');
          } catch (err) {
            if (nlog) nlog.textContent = `更新失败: ${err.message || err}`;
            this.showToast('整包更新失败');
          }
        });
      }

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
      body.querySelector('#nx-apply-data-upd').addEventListener('click', async () => {
        const log = body.querySelector('#nx-upd-log');
        try {
          await persistUpdCfg();
          const res = await window.NexusHotUpdate.applyDataHotUpdate((m) => { if (log) log.textContent = m; });
          this.showToast(`词库热更新完成 (${res.updatedCount} 个文件已生效)`);
          this.renderTab();
        } catch (err) {
          if (log) log.textContent = `热更新失败: ${err.message || err}`;
          this.showToast('词库热更新失败');
        }
      });
      body.querySelector('#nx-dl-ext-upd').addEventListener('click', async () => {
        try { await persistUpdCfg(); await window.NexusHotUpdate.downloadExtensionPackage(); this.showToast('已开始下载最新插件包'); }
        catch (err) { this.showToast(String(err.message || err)); }
      });
      body.querySelector('#nx-rollback-data').addEventListener('click', async () => {
        await window.NexusHotUpdate.rollbackDataPatches();
        this.showToast('已回滚至内置离线词库');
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
          <button class="nexus-mini-btn" data-nx-act="fav">★收藏</button>
        </span>
      `;

      bar.querySelector('[data-nx-act="pick"]').addEventListener('click', (e) => {
        e.stopPropagation();
        this.openItemAffixPicker(entry);
      });
      bar.querySelector('[data-nx-act="fav"]').addEventListener('click', async (e) => {
        e.stopPropagation();
        const name = [entry.item?.name, entry.item?.typeLine].filter(Boolean).join(' ');
        await window.NexusSyncEngine.saveItem({
          itemId: entry.id,
          name: window.NexusI18nEngine.translateName(entry.item?.name) || name,
          priceText: view.priceText,
          metrics: view
        });
        this.showToast(`已收藏装备: ${name}`);
      });

      targetHost.appendChild(bar);
    }
  }

  window.NexusHudUI = new HudUI();
})();
