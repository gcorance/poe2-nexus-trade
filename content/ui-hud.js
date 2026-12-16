/**
 * POE2 Nexus Trade - Cyber-Obsidian Sci-Fi Shadow DOM HUD & Command Drawer (v1.1.0)
 * Features DianJiangTai-style Equipment Grid -> Base Type -> Sectioned Affix Picker (AND / NOT)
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
      transition: all 0.15s;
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
      transition: all 0.15s;
    }
    .dock-btn:hover {
      background: rgba(0, 240, 255, 0.22);
      border-color: var(--cyan);
      color: #fff;
      box-shadow: 0 0 12px rgba(0, 240, 255, 0.25);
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
    }
    .drawer-title {
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #f8fafc;
    }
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
      grid-template-columns: repeat(5, 1fr);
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
      padding: 9px 4px;
      cursor: pointer;
      transition: all 0.15s;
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

    /* DianJiangTai-style Equipment Visual Grid */
    .eq-group-lbl {
      font-size: 10px;
      color: #94a3b8;
      margin: 6px 0 4px;
      font-weight: 600;
    }
    .eq-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
    }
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
      transition: all 0.12s;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .eq-chip:hover {
      border-color: rgba(0, 240, 255, 0.55);
      color: #fff;
      background: rgba(0, 240, 255, 0.09);
    }
    .eq-chip.active {
      background: linear-gradient(135deg, rgba(0, 240, 255, 0.22), rgba(99, 102, 241, 0.25));
      border-color: var(--cyan);
      color: #fff;
      font-weight: 700;
      box-shadow: 0 0 10px rgba(0, 240, 255, 0.2);
    }

    /* Section Filter Pills (基础 / 渎灵 / 精华 / 腐化 / 增幅器...) */
    .sect-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 8px;
    }
    .sect-pill {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border-dim);
      color: #94a3b8;
      border-radius: 99px;
      padding: 3px 9px;
      font-size: 11px;
      cursor: pointer;
      transition: all 0.12s;
    }
    .sect-pill:hover { border-color: var(--cyan); color: #e2e8f0; }
    .sect-pill.active {
      background: rgba(0, 240, 255, 0.18);
      border-color: var(--cyan);
      color: var(--cyan);
      font-weight: 700;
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
      transition: all 0.15s;
    }
    .btn:hover { background: rgba(0, 240, 255, 0.24); color: #fff; }
    .btn.primary {
      background: linear-gradient(135deg, #06b6d4, #6366f1);
      border-color: transparent;
      color: #fff;
    }
    .btn.primary:hover { filter: brightness(1.12); }
    .btn.gold {
      border-color: rgba(245, 158, 11, 0.45);
      background: rgba(245, 158, 11, 0.14);
      color: #fcd34d;
    }
    .btn.danger {
      border-color: rgba(244, 63, 94, 0.45);
      background: rgba(244, 63, 94, 0.14);
      color: #fda4af;
    }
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
      transition: border-color 0.15s;
    }
    .list-item:hover { border-color: rgba(0, 240, 255, 0.4); }
    .list-item.picked {
      border-color: rgba(16, 185, 129, 0.55);
      background: rgba(16, 185, 129, 0.08);
    }
    .item-main { flex: 1; min-width: 0; }
    .item-title {
      font-size: 12px;
      color: #f1f5f9;
      word-break: break-word;
      line-height: 1.35;
    }
    .item-sub {
      font-size: 10px;
      color: #94a3b8;
      font-family: var(--mono);
      margin-top: 2px;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
      margin-bottom: 8px;
    }
    .kpi-box {
      background: rgba(0, 0, 0, 0.35);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      padding: 7px 8px;
      text-align: center;
    }
    .kpi-val {
      font-family: var(--mono);
      font-size: 15px;
      font-weight: 700;
      color: var(--cyan);
    }
    .kpi-lbl { font-size: 10px; color: #94a3b8; margin-top: 2px; }

    .sort-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px;
    }
    .sort-chip {
      text-align: left;
      padding: 7px 9px;
      background: rgba(255,255,255,0.03);
      border: 1px solid var(--border-dim);
      border-radius: 8px;
      color: #cbd5e1;
      font-size: 11px;
      cursor: pointer;
      transition: all 0.15s;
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
      transition: all 0.2s;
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
    .tag.gold {
      background: rgba(245, 158, 11, 0.15);
      color: #fbbf24;
      border-color: rgba(245, 158, 11, 0.35);
    }
    .tag.cyan {
      background: rgba(0, 240, 255, 0.14);
      color: #22d3ee;
      border-color: rgba(0, 240, 255, 0.35);
    }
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
    .nexus-pill.gold {
      background: rgba(245, 158, 11, 0.14);
      border-color: rgba(245, 158, 11, 0.38);
      color: #fcd34d;
    }
    .nexus-pill.emerald {
      background: rgba(16, 185, 129, 0.14);
      border-color: rgba(16, 185, 129, 0.38);
      color: #6ee7b7;
    }
    .nexus-pill.indigo {
      background: rgba(99, 102, 241, 0.18);
      border-color: rgba(129, 140, 248, 0.42);
      color: #c7d2fe;
    }
    .nexus-pill.rose {
      background: rgba(244, 63, 94, 0.18);
      border-color: rgba(244, 63, 94, 0.45);
      color: #fda4af;
    }
    .nexus-card-act {
      margin-left: auto;
      display: inline-flex;
      gap: 5px;
    }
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
    .nexus-seller-hl {
      outline: 2px solid #00f0ff !important;
      box-shadow: 0 0 20px rgba(0, 240, 255, 0.35) !important;
    }
  `;

  function escHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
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
      this.pickedStatIds = new Set();
      this.extractedItemMods = null;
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
      const sortOpts = window.NexusCalcEngine.getSortOptions()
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
          <select class="dock-select" id="nx-quick-sort" title="去镶嵌物前端极速排序">
            ${sortOpts}
          </select>
          <button class="dock-btn warn" id="nx-dup-pill" title="查看重复卖家">
            重复卖家 <span class="badge-num" id="nx-dup-cnt">0</span>
          </button>
          <button class="dock-btn" id="nx-toggle-drawer">控制台</button>
        </div>

        <div class="drawer" id="nx-drawer">
          <div class="drawer-header">
            <div class="drawer-title">⚡ POE2 NEXUS COMMAND CENTER</div>
            <button class="close-btn" id="nx-close-drawer" title="收起">×</button>
          </div>
          <div class="tabs" id="nx-tabs">
            <button class="tab-btn active" data-tab="affix">选装备/词条</button>
            <button class="tab-btn" data-tab="calc">计算排序</button>
            <button class="tab-btn" data-tab="seller">重复卖家</button>
            <button class="tab-btn" data-tab="fav">收藏同步</button>
            <button class="tab-btn" data-tab="update">热更新</button>
          </div>
          <div class="drawer-body" id="nx-body"></div>
        </div>

        <div class="toast" id="nx-toast"></div>
      `;
    }

    _bindShellEvents() {
      const $ = (sel) => this.shadow.querySelector(sel);

      $('#nx-lang-pill').addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-lang]');
        if (!btn) return;
        const lang = btn.getAttribute('data-lang');
        this.shadow.querySelectorAll('#nx-lang-pill button').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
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
        this.activeTab = btn.getAttribute('data-tab');
        this.shadow.querySelectorAll('#nx-tabs .tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.renderTab();
      });

      const dock = $('#nx-dock');
      const dragHandle = $('#nx-drag');
      let dragging = false, startX = 0, startY = 0, origRight = 18, origTop = 76;
      dragHandle.addEventListener('mousedown', (e) => {
        dragging = true;
        startX = e.clientX;
        startY = e.clientY;
        const rect = dock.getBoundingClientRect();
        origRight = window.innerWidth - rect.right;
        origTop = rect.top;
        e.preventDefault();
      });
      window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        dock.style.right = `${Math.max(8, origRight - dx)}px`;
        dock.style.top = `${Math.max(8, origTop + dy)}px`;
      });
      window.addEventListener('mouseup', () => { dragging = false; });
    }

    openDrawer(tab) {
      if (tab) {
        this.activeTab = tab;
        this.shadow.querySelectorAll('#nx-tabs .tab-btn').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-tab') === tab);
        });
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
      const matched = allMods.map((m) => ({
        group: m.group,
        ...window.NexusI18nEngine.matchRolledMod(m.text)
      }));
      this.extractedItemMods = {
        name: [item.name, item.typeLine].filter(Boolean).join(' '),
        mods: matched
      };
      this.openDrawer('affix');
    }

    renderTab() {
      const body = this.shadow?.querySelector('#nx-body');
      if (!body) return;
      if (this.activeTab === 'affix') this._renderAffixTab(body);
      else if (this.activeTab === 'calc') this._renderCalcTab(body);
      else if (this.activeTab === 'seller') this._renderSellerTab(body);
      else if (this.activeTab === 'fav') this._renderFavTab(body);
      else if (this.activeTab === 'update') this._renderUpdateTab(body);
    }

    // ==================== TAB 1: DIANJIANGTAI-STYLE EQUIPMENT -> AFFIX PICKER ====================
    _renderAffixTab(body) {
      const i18n = window.NexusI18nEngine;
      const eqGroups = i18n.getEquipmentGroups();
      const sections = i18n.getSectionsForCategory(this.selectedCategory);
      const bases = i18n.getBasesForCategory(this.selectedCategory);

      // Find label of active equipment
      let activeEqLabel = '全部装备 (未限定部位)';
      for (const g of eqGroups) {
        const hit = g.items.find((x) => x.id === this.selectedCategory);
        if (hit) { activeEqLabel = hit.label; break; }
      }

      // 1. Extracted item mods card (if triggered from an item card)
      let extractedHtml = '';
      if (this.extractedItemMods) {
        const rows = this.extractedItemMods.mods.map((m, idx) => `
          <div class="list-item">
            <div class="item-main">
              <div class="item-title"><span class="tag cyan">${m.group}</span> ${escHtml(m.localized)}</div>
              <div class="item-sub">${escHtml(m.en)}</div>
            </div>
            <input class="input min-input" type="number" data-ext-min="${idx}" value="${m.value !== '' ? Math.floor(m.value * 0.85) : ''}" placeholder="Min">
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

      // 2. Equipment Visual Grid (collapsible once user picks an item slot)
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

      // 3. Optional Base Type selector when an equipment slot has bases in poe2-base-bank.json
      const baseSelectHtml = bases.length > 0 ? `
        <select class="select" id="nx-base-sel" style="margin-top:6px;">
          <option value="">不限底材 (${bases.length} 种可选底材)</option>
          ${bases.map((b) => `<option value="${escHtml(b.en)}" ${this.selectedBaseEn === b.en ? 'selected' : ''}>${escHtml(b.label)} (${escHtml(b.en)})</option>`).join('')}
        </select>
      ` : '';

      // 4. Dynamic Affix Source Section Pills (基础 / 渎灵 / 精华 / 腐化 / 增幅器 / 绑定...)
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
          <input class="input" id="nx-affix-q" value="${escHtml(this.affixQuery)}" placeholder="搜索当前装备词条，如: 火焰抗性 / life / 精魂 / 攻速..." />
          ${sectHtml}
        </div>

        <div id="nx-affix-list"></div>
      `;

      this._renderAffixListOnly(body);

      // Events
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
          this.selectedSection = 'normal'; // Default to Base (基础) pool like DianJiangTai!
          const sects = i18n.getSectionsForCategory(cat);
          if (!sects.some((s) => s.id === 'normal')) this.selectedSection = '';
          this.selectedBaseEn = '';
          this.eqGridCollapsed = true; // Auto-collapse grid so user immediately sees affixes!
          window.NexusMain.sendBridge('SET_CATEGORY', { category: cat });
          this.showToast(`已锁定装备: ${btn.textContent.trim()}，已加载专属词条池`);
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

      body.querySelector('#nx-trigger-search-2')?.addEventListener('click', () => {
        window.NexusMain.sendBridge('TRIGGER_SEARCH', {});
      });

      body.querySelector('#nx-clear-ext')?.addEventListener('click', () => {
        this.extractedItemMods = null;
        this.renderTab();
      });

      body.querySelector('#nx-run-search')?.addEventListener('click', () => {
        window.NexusMain.sendBridge('TRIGGER_SEARCH', {});
      });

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

    _renderAffixListOnly(body) {
      const listEl = body.querySelector('#nx-affix-list');
      if (!listEl) return;
      const affixes = window.NexusI18nEngine.searchAffixes({
        category: this.selectedCategory,
        section: this.selectedSection,
        query: this.affixQuery,
        limit: 60
      });
      listEl.innerHTML = affixes.map((a) => `
        <div class="list-item ${this.pickedStatIds.has(a.id) ? 'picked' : ''}">
          <div class="item-main">
            <div class="item-title">${escHtml(a.label)}</div>
            <div class="item-sub">${escHtml(a.en)} ${a.tierMax ? `<span class="tag gold">T1: ${a.tierMax}</span>` : ''}</div>
          </div>
          <input class="input min-input" type="number" data-affix-min="${escHtml(a.id)}" placeholder="Min">
          <button class="btn sm" data-affix-add="${escHtml(a.id)}" title="加入必中组 (AND)">+必中</button>
          <button class="btn sm danger" data-affix-not="${escHtml(a.id)}" title="加入排除组 (NOT)">非</button>
        </div>
      `).join('') || '<div class="muted">当前装备/分区下未匹配到词条，可切换「全部」分区或更换关键词。</div>';
    }

    // ==================== TAB 2: CALC & SORT ====================
    _renderCalcTab(body) {
      const calc = window.NexusCalcEngine;
      const all = Array.from(calc.metricsById.values());
      const topDps = all.reduce((mx, x) => Math.max(mx, x.totalDps || 0), 0);
      const topRes = all.reduce((mx, x) => Math.max(mx, x.totalEleRes || 0), 0);
      const topDef = all.reduce((mx, x) => Math.max(mx, x.totalDef || 0), 0);

      const chips = calc.getSortOptions().map((opt) => `
        <button class="sort-chip ${calc.activeSort === opt.key ? 'active' : ''}" data-sort="${opt.key}">
          ${escHtml(opt.label)}
        </button>
      `).join('');

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">${all.length}</div><div class="kpi-lbl">已解析物品</div></div>
          <div class="kpi-box"><div class="kpi-val">${topDps > 0 ? topDps.toFixed(0) : topRes + '%'}</div><div class="kpi-lbl">${topDps > 0 ? '最高净DPS' : '最高净元素抗'}</div></div>
          <div class="kpi-box"><div class="kpi-val">${topDef > 0 ? topDef : '-'}</div><div class="kpi-lbl">最高净防御</div></div>
        </div>
        <div class="section-card">
          <div class="section-title"><span>去镶嵌物极速前端排序 (不计符文/灵魂核心)</span></div>
          <div class="sort-grid">${chips}</div>
          <div class="muted" style="margin-top:8px;">
            严格剔除 <code>runeMods</code> 与已镶嵌符文/灵魂核心提供的抗性、物理%、元素点伤、攻速与局部防御%，并按 POE2 乘法品质公式反推纯净裸装数值及 @20% 品质潜能。
          </div>
        </div>
      `;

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
        se.startBatchScan({
          maxTotal: 60,
          delayMs: 1450,
          onProgress: (m) => { if (msgEl) msgEl.textContent = m; }
        });
        this.renderTab();
      });

      body.querySelector('#nx-stop-scan')?.addEventListener('click', () => {
        se.stopBatchScan();
        this.renderTab();
      });

      body.querySelector('#nx-seller-sort')?.addEventListener('click', () => {
        se.sortBy = se.sortBy === 'count' ? 'price' : 'count';
        this.renderTab();
      });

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

    // ==================== TAB 4: FAVORITES & REMOTE SYNC ====================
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
            <div class="item-sub">${x.metrics ? `净DPS:${x.metrics.totalDps || '-'} | 净元素抗:${x.metrics.totalEleRes || 0}%` : ''}</div>
          </div>
          <button class="btn sm danger" data-del-item="${escHtml(x.id)}">删</button>
        </div>
      `).join('') || '<div class="muted">点击搜索结果卡片上的「★ 收藏」即可收藏单件装备。</div>';

      body.innerHTML = `
        <div class="section-card">
          <div class="section-title"><span>收藏当前搜索</span></div>
          <div class="row-flex">
            <input class="input" id="nx-fav-title" placeholder="输入收藏名称（如：高ES头盔 / 毕业弓）" />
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
              <input class="input" id="nx-gist-token" type="password" value="${escHtml(cfg.gistToken)}" placeholder="GitHub Token (需勾选 gist 权限)" />
              <input class="input" id="nx-gist-id" value="${escHtml(cfg.gistId)}" placeholder="Gist ID (留空则首次同步自动创建私有 Gist)" />
            ` : `
              <input class="input" id="nx-wd-url" value="${escHtml(cfg.webdavUrl)}" placeholder="WebDAV 目录地址" />
              <div class="row-flex">
                <input class="input" id="nx-wd-user" value="${escHtml(cfg.webdavUser)}" placeholder="账号" />
                <input class="input" id="nx-wd-pass" type="password" value="${escHtml(cfg.webdavPass)}" placeholder="应用密码" />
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

    // ==================== TAB 5: HOT UPDATE ====================
    _renderUpdateTab(body) {
      const settings = window.NexusMain.settings;
      const cfg = settings.updateConfig || {};
      const st = window.NexusHotUpdate.status;
      const localExtVer = chrome.runtime.getManifest().version;
      const localDataVer = window.NexusI18nEngine.dataVersion;

      body.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-box"><div class="kpi-val">v${escHtml(localExtVer)}</div><div class="kpi-lbl">插件版本</div></div>
          <div class="kpi-box"><div class="kpi-val" style="font-size:12px;">${escHtml(localDataVer)}</div><div class="kpi-lbl">词库版本</div></div>
          <div class="kpi-box"><div class="kpi-val" style="color:${st?.hasDataUpdate || st?.hasExtUpdate ? 'var(--gold)' : 'var(--emerald)'}">${st?.hasDataUpdate || st?.hasExtUpdate ? '有更新' : '最新'}</div><div class="kpi-lbl">状态</div></div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>热更新源配置 (GitHub / 自定义链接)</span></div>
          <div class="col-flex">
            <select class="select" id="nx-upd-src">
              <option value="github" ${cfg.sourceType !== 'custom' ? 'selected' : ''}>GitHub 仓库 (自动读取 update-manifest.json)</option>
              <option value="custom" ${cfg.sourceType === 'custom' ? 'selected' : ''}>自定义 JSON 链接 (任意直链/CDN)</option>
            </select>
            ${cfg.sourceType !== 'custom' ? `
              <input class="input" id="nx-upd-repo" value="${escHtml(cfg.githubRepo || '')}" placeholder="GitHub 仓库，例如: yourname/poe2-nexus-trade" />
              <input class="input" id="nx-upd-branch" value="${escHtml(cfg.githubBranch || 'main')}" placeholder="分支名，默认 main" />
            ` : `
              <input class="input" id="nx-upd-custom" value="${escHtml(cfg.customManifestUrl || '')}" placeholder="https://example.com/update-manifest.json" />
            `}
            <div class="row-flex">
              <button class="btn" id="nx-save-upd-cfg" style="flex:1;">保存更新源</button>
              <button class="btn primary" id="nx-check-upd" style="flex:1;">立即检查更新</button>
            </div>
          </div>
        </div>

        <div class="section-card">
          <div class="section-title"><span>一键热更新操作</span></div>
          <div class="col-flex">
            <button class="btn primary" id="nx-apply-data-upd">⚡ 词库/汉化零重启热更新 (写入 IndexedDB)</button>
            <button class="btn gold" id="nx-dl-ext-upd">⬇ 下载最新插件安装包 (.zip)</button>
            <button class="btn danger" id="nx-rollback-data">↩ 回滚至插件内置离线词库</button>
            <div class="muted" id="nx-upd-log">
              ${st?.error ? `错误: ${escHtml(st.error)}` : (st ? `远程词库: ${escHtml(st.remoteDataVersion)} | 远程插件: v${escHtml(st.remoteExtVersion)} ${st.changelog ? '<br/>更新日志: ' + escHtml(st.changelog) : ''}` : '配置好 GitHub 仓库或自定义链接后，即可一键检查并热更新 poe2db.tw 汉化与词条库。')}
            </div>
          </div>
        </div>
      `;

      body.querySelector('#nx-upd-src').addEventListener('change', async (e) => {
        settings.updateConfig.sourceType = e.target.value;
        await window.NexusMain.saveSettings();
        this.renderTab();
      });

      const persistUpdCfg = async () => {
        const src = body.querySelector('#nx-upd-src').value;
        settings.updateConfig.sourceType = src;
        if (src === 'github') {
          settings.updateConfig.githubRepo = body.querySelector('#nx-upd-repo')?.value.trim() || '';
          settings.updateConfig.githubBranch = body.querySelector('#nx-upd-branch')?.value.trim() || 'main';
        } else {
          settings.updateConfig.customManifestUrl = body.querySelector('#nx-upd-custom')?.value.trim() || '';
        }
        await window.NexusMain.saveSettings();
        chrome.runtime.sendMessage({ action: 'NEXUS_REFRESH_ALARM' });
      };

      body.querySelector('#nx-save-upd-cfg').addEventListener('click', async () => {
        await persistUpdCfg();
        this.showToast('热更新源已保存');
      });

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
          const res = await window.NexusHotUpdate.applyDataHotUpdate((m) => {
            if (log) log.textContent = m;
          });
          this.showToast(`词库热更新完成 (${res.updatedCount} 个文件已生效)`);
          this.renderTab();
        } catch (err) {
          if (log) log.textContent = `热更新失败: ${err.message || err}`;
          this.showToast('词库热更新失败');
        }
      });

      body.querySelector('#nx-dl-ext-upd').addEventListener('click', async () => {
        try {
          await persistUpdCfg();
          await window.NexusHotUpdate.downloadExtensionPackage();
          this.showToast('已开始下载最新插件包');
        } catch (err) {
          this.showToast(String(err.message || err));
        }
      });

      body.querySelector('#nx-rollback-data').addEventListener('click', async () => {
        await window.NexusHotUpdate.rollbackDataPatches();
        this.showToast('已回滚至内置离线词库');
        this.renderTab();
      });
    }

    renderItemCardBar(rowEl, entry, metrics, sellerInfo) {
      if (!rowEl || !metrics) return;
      const old = rowEl.querySelector('.nexus-card-bar');
      if (old) old.remove();

      const targetHost = rowEl.querySelector('.middle') || rowEl.querySelector('.itemBoxContent') || rowEl;
      const bar = document.createElement('div');
      bar.className = 'nexus-card-bar';

      const pills = [];
      if (metrics.isWeapon) {
        pills.push(`<span class="nexus-pill gold" title="不考虑镶嵌物总DPS">净DPS ${metrics.totalDps}${metrics.totalDpsQ20 > metrics.totalDps ? ` (20品:${metrics.totalDpsQ20})` : ''}</span>`);
        if (metrics.pDps > 0) pills.push(`<span class="nexus-pill">物理 ${metrics.pDps}</span>`);
        if (metrics.eDps > 0) pills.push(`<span class="nexus-pill indigo">元素 ${metrics.eDps}</span>`);
        pills.push(`<span class="nexus-pill" title="不考虑镶嵌物单发均伤">净DPH ${metrics.totalDph}</span>`);
      }
      if (metrics.isArmour) {
        if (metrics.es > 0) pills.push(`<span class="nexus-pill">净盾 ${metrics.es}${metrics.esQ20 > metrics.es ? `→${metrics.esQ20}` : ''}</span>`);
        if (metrics.evasion > 0) pills.push(`<span class="nexus-pill emerald">净闪 ${metrics.evasion}${metrics.evasionQ20 > metrics.evasion ? `→${metrics.evasionQ20}` : ''}</span>`);
        if (metrics.armour > 0) pills.push(`<span class="nexus-pill gold">净甲 ${metrics.armour}${metrics.armourQ20 > metrics.armour ? `→${metrics.armourQ20}` : ''}</span>`);
      }
      if (metrics.totalEleRes > 0 || metrics.chaosRes > 0) {
        pills.push(`<span class="nexus-pill emerald" title="不考虑镶嵌物抗性">净元素抗 ${metrics.totalEleRes}%${metrics.chaosRes ? ` / 混${metrics.chaosRes}%` : ''}</span>`);
      }
      if (metrics.hasRunes) {
        pills.push(`<span class="nexus-pill rose" title="已自动剔除镶嵌物加成">已去镶嵌×${Math.max(1, metrics.socketedCount)}</span>`);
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
          priceText: metrics.priceText,
          metrics
        });
        this.showToast(`已收藏装备: ${name}`);
      });

      targetHost.appendChild(bar);
    }
  }

  window.NexusHudUI = new HudUI();
})();
