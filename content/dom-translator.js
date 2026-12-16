/**
 * POE2 Nexus Trade - High-Performance Incremental DOM Translator (v1.1.4)
 * Modeled after DianJiangTai's zero-lag in-place text-node translation engine:
 *  - Translates POE2 Trade UI (1315+ official site terms + dynamic regex patterns)
 *  - Translates POE2 item cards (.item-popup, .item-mod, .resultset .row, .itemBoxContent):
 *      * Item header names & magic/rare partial base names (poe2-names.json / poe2-names-tw.json)
 *      * Mod lines via multiline table, [data-field] statId, normalized skeleton & loose singular/plural fallback
 *      * Item properties, requirements, buyout notes (~b/o), status badges, buttons, and placeholders
 *  - Preserves every original TextNode value in a Map so switching 简/繁/EN is
 *    instantaneous and 100% reversible WITHOUT refreshing the page!
 */
(() => {
  'use strict';

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT', 'SVG']);

  const DMG_CN = {
    physical: '物理伤害', elemental: '元素伤害', fire: '火焰伤害',
    cold: '冰霜伤害', lightning: '闪电伤害', chaos: '混沌伤害', total: '总伤害'
  };
  const DEF_CN = {
    'armour': '护甲', 'evasion rating': '闪避值', 'evasion': '闪避值',
    'energy shield': '能量护盾', 'spirit': '精魂', 'ward': '结界',
    'block chance': '格挡几率', 'critical hit chance': '暴击几率',
    'critical strike chance': '暴击几率', 'attacks per second': '每秒攻击次数',
    'weapon range': '武器范围', 'reload time': '装填时间',
    'item level': '物品等级', 'area level': '区域等级',
    'waystone tier': '换界石阶级', 'charm slots': '护符槽位', 'stack size': '堆叠数量'
  };
  const QUAL_CN = {
    'attribute modifiers': '属性词缀', 'defences': '防御', 'defence modifiers': '防御词缀',
    'attack modifiers': '攻击词缀', 'caster modifiers': '法术词缀',
    'life and mana modifiers': '生命与魔力词缀', 'physical modifiers': '物理词缀',
    'elemental modifiers': '元素词缀', 'resistance modifiers': '抗性词缀',
    'speed modifiers': '速度词缀', 'critical modifiers': '暴击词缀',
    'minion modifiers': '召唤物词缀', 'elemental resistance modifiers': '元素抗性词缀'
  };
  const CURRENCY_CN = {
    exalted: '崇高石', exalt: '崇高石', ex: '崇高石',
    divine: '神圣石', div: '神圣石',
    chaos: '混沌石', c: '混沌石',
    alch: '点金石', alchemy: '点金石',
    regal: '富豪石', chance: '机会石', vaal: '瓦尔宝珠',
    annul: '剥离石', mirror: '卡兰德的魔镜',
    transmute: '蜕变石', aug: '增幅石', wisdom: '知识卷轴',
    gcp: '宝石匠的棱镜', jeweller: '工匠石'
  };
  const TIME_CN = {
    second: '秒', minute: '分钟', hour: '小时', day: '天', week: '周', month: '个月', year: '年'
  };

  function translateRequiresBody(rest) {
    return rest
      .replace(/\bLevel\b/gi, '等级')
      .replace(/\bStr\b/gi, '力量')
      .replace(/\bDex\b/gi, '敏捷')
      .replace(/\bInt\b/gi, '智慧');
  }

  // Dynamic sentence patterns (returns zh-CN; auto-converted to zh-TW when lang === 'zh-TW')
  const PATTERNS_ZH = [
    [/^Showing\s+([\d,]+)\s+Results?\s*\(([\d,]+\+?)\s+Matched\)$/i, (m) => `显示 ${m[1]} 条结果（匹配 ${m[2]}）`],
    [/^Showing\s+all\s+([\d,]+)$/i, (m) => `显示全部 ${m[1]} 条`],
    [/^(\d+)\s+uses?\s+remaining$/i, (m) => `剩余 ${m[1]} 次使用`],
    [/^~(b\/o|price)\s+([\d.]+)\s+([a-zA-Z\- ]+)$/i, (m) => {
      const prefix = m[1].toLowerCase() === 'b/o' ? '一口价' : '定价';
      const curKey = m[3].trim().toLowerCase();
      const cur = CURRENCY_CN[curKey] || m[3].trim();
      return `${prefix} ${m[2]} ${cur}`;
    }],
    [/^(Physical|Elemental|Fire|Cold|Lightning|Chaos|Total)\s+Damage\s*:\s*(.+)$/i, (m) => `${DMG_CN[m[1].toLowerCase()] || m[1]}: ${m[2]}`],
    [/^(Armour|Evasion Rating|Evasion|Energy Shield|Spirit|Ward|Block Chance|Critical Hit Chance|Critical Strike Chance|Attacks per Second|Weapon Range|Reload Time|Item Level|Area Level|Waystone Tier|Charm Slots|Stack Size)\s*:\s*(.+)$/i,
      (m) => `${DEF_CN[m[1].toLowerCase()] || m[1]}: ${m[2]}`],
    [/^Quality(?:\s*\(([^)]+)\))?\s*:\s*(.+)$/i,
      (m) => (m[1] ? `品质（${QUAL_CN[m[1].trim().toLowerCase()] || m[1]}）: ` : '品质: ') + m[2]],
    [/^Requires\s+(.+)$/i, (m) => `需求 ${translateRequiresBody(m[1])}`],
    [/^(?:listed\s+)?(\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i,
      (m) => `${m[1]} ${TIME_CN[m[2].toLowerCase()]}前${/^listed/i.test(m[0]) ? '上架' : ''}`],
    [/^Recovers\s+([\d.]+)\s+(Life|Mana)\s+over\s+([\d.]+)\s+Seconds?$/i,
      (m) => `在 ${m[3]} 秒内恢复 ${m[1]} 点${/^life$/i.test(m[2]) ? '生命' : '魔力'}`],
    [/^Consumes\s+([\d.]+)\s+of\s+([\d.]+)\s+Charges?\s+on\s+Use$/i,
      (m) => `使用时消耗 ${m[1]} / ${m[2]} 层充能`],
    [/^Currently\s+has\s+([\d.]+)\s+Charges?$/i, (m) => `当前拥有 ${m[1]} 层充能`],
    [/^([\d.]+)%\s+reduced\s+Charges\s+per\s+Use$/i, (m) => `每次使用消耗充能降低 ${m[1]}%`]
  ];

  const ITEM_HEADER_SEL = '.item-popup__header-line, .itemHeader, .itemName, .typeLine, .item-popup .name, [class*="history"] a, [class*="history"] span, .history-row';
  const ITEM_MOD_SEL = '.item-mod, .explicitMod, .implicitMod, .enchantMod, .fracturedMod, .runeMod, .desecratedMod, .craftedMod, .lc.s[data-field], [data-field]';
  const ITEM_CARD_SEL = '.item-popup, .itemBoxContent, .resultset .row, .middle';

  class DomTranslator {
    constructor() {
      this.orig = new Map();     // TextNode -> original English string
      this.phOrig = new Map();   // InputElement -> original placeholder
      this.roots = new Set();
      this.fullQueued = false;
      this.phDirty = true;
      this.timer = null;
      this.observer = null;
      this.pruneAt = 0;
    }

    start() {
      if (this.observer) return;
      this.observer = new MutationObserver((muts) => {
        if (document.hidden) return;
        for (let i = 0; i < muts.length; i++) {
          const m = muts[i];
          if (m.type === 'characterData') {
            if (m.target && m.target.isConnected && !this._isInsideHud(m.target)) {
              this.roots.add(m.target);
            }
          } else if (m.type === 'childList') {
            const added = m.addedNodes;
            for (let j = 0; j < added.length; j++) {
              const nd = added[j];
              if (nd && nd.isConnected && !this._isInsideHud(nd)) {
                this.roots.add(nd);
              }
            }
            if (added.length > 0) this.phDirty = true;
          } else if (m.type === 'attributes' && m.attributeName === 'placeholder') {
            this.phDirty = true;
          }
        }
        if (this.roots.size > 350) {
          this.roots.clear();
          this.fullQueued = true;
        }
        this.schedule(false);
      });

      this.observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder']
      });

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) this.schedule(true);
      });

      // Multi-pass initial scan to catch asynchronous Vue 3 hydration
      this.schedule(true);
      setTimeout(() => this.schedule(true), 600);
      setTimeout(() => this.schedule(true), 1800);
    }

    _isInsideHud(node) {
      const el = node.nodeType === 3 ? node.parentElement : node;
      if (!el || !el.closest) return false;
      return Boolean(el.closest('#poe2-nexus-hud-host, .nexus-card-bar'));
    }

    onLanguageChanged() {
      for (const [node, origVal] of this.orig.entries()) {
        if (node.isConnected && node.nodeValue !== origVal) {
          node.nodeValue = origVal;
        }
      }
      for (const [input, origPh] of this.phOrig.entries()) {
        if (input.isConnected && input.getAttribute('placeholder') !== origPh) {
          input.setAttribute('placeholder', origPh);
        }
      }
      this.orig.clear();
      this.phOrig.clear();
      if (window.NexusI18nEngine.lang !== 'en') {
        this.schedule(true);
      }
    }

    schedule(full = false) {
      if (full) {
        this.fullQueued = true;
        this.phDirty = true;
      }
      if (this.timer) return;
      this.timer = setTimeout(() => this._flush(), 100);
    }

    _flush() {
      this.timer = null;
      if (document.hidden) return;
      const i18n = window.NexusI18nEngine;
      if (!i18n || !i18n.loaded || i18n.lang === 'en') {
        this.roots.clear();
        this.fullQueued = false;
        return;
      }

      if (this.fullQueued) {
        this._translateSubtree(document.body);
      } else {
        for (const r of this.roots) {
          if (r && r.isConnected) this._translateSubtree(r);
        }
      }
      this.roots.clear();
      this.fullQueued = false;

      if (this.phDirty) {
        this._translatePlaceholders();
        this.phDirty = false;
      }

      const now = Date.now();
      if (now - this.pruneAt > 20000) {
        this.pruneAt = now;
        for (const n of this.orig.keys()) { if (!n.isConnected) this.orig.delete(n); }
        for (const el of this.phOrig.keys()) { if (!el.isConnected) this.phOrig.delete(el); }
      }
    }

    _translateSubtree(root) {
      if (!root) return;
      if (root.nodeType === 3) {
        try { this._translateTextNode(root); } catch (_) {}
        return;
      }
      if (root.nodeType !== 1 || SKIP_TAGS.has(root.tagName) || this._isInsideHud(root)) return;

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => {
          const pe = n.parentElement;
          if (!pe || SKIP_TAGS.has(pe.tagName)) return NodeFilter.FILTER_REJECT;
          if (pe.closest('#poe2-nexus-hud-host, .nexus-card-bar, .profile-link, .character-name, .multiselect__content-wrapper')) {
            return NodeFilter.FILTER_REJECT;
          }
          const txt = n.nodeValue;
          if (!txt || !/[A-Za-z]/.test(txt)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      let n;
      while ((n = walker.nextNode())) {
        try { this._translateTextNode(n); } catch (_) {}
      }
    }

    _matchDynamicPatterns(trimmed, i18n) {
      // Merchant History combined line: "Sold: <Item Name> For:" or "Bought: <Item Name> For:"
      const mh = /^(Sold|Bought)\s*:\s*(.+?)(?:\s+For\s*:?)?$/i.exec(trimmed);
      if (mh) {
        const verb = mh[1].toLowerCase() === 'sold' ? '售出' : '购入';
        const hasFor = /\s+For\s*:?$/i.test(trimmed);
        const itemPart = mh[2].trim();
        const itemZh = i18n.translateName(itemPart) || itemPart;
        const out = `${verb}: ${itemZh}${hasFor ? ' 成交价:' : ''}`;
        return i18n.lang === 'zh-TW' ? i18n.toTraditional(out) : out;
      }

      // POE2 Rune / Soul Core prefix: "Martial Weapon: ..." / "Wand or Staff: ..." / "Armour: ..."
      const mw = /^(Martial Weapon|Wand or Staff|Armour)\s*:\s*(.+)$/i.exec(trimmed);
      if (mw) {
        const preMap = { 'martial weapon': '战斗武器', 'wand or staff': '法杖或长杖', armour: '护甲' };
        const restZh = i18n.translateModLine(mw[2], '');
        if (restZh) {
          const pre = preMap[mw[1].toLowerCase()] || mw[1];
          const out = `${pre}：${restZh}`;
          return i18n.lang === 'zh-TW' ? i18n.toTraditional(out) : out;
        }
      }

      for (let i = 0; i < PATTERNS_ZH.length; i++) {
        const [re, fn] = PATTERNS_ZH[i];
        const m = trimmed.match(re);
        if (m) {
          const out = fn(m);
          return i18n.lang === 'zh-TW' ? i18n.toTraditional(out) : out;
        }
      }
      return null;
    }

    _translateTextNode(node) {
      const i18n = window.NexusI18nEngine;
      const cur = node.nodeValue;
      if (!cur || !/[A-Za-z]/.test(cur)) return;

      const raw = this.orig.has(node) ? this.orig.get(node) : cur;
      const trimmed = raw.trim();
      if (!trimmed || trimmed.length > 260) return;

      const pe = node.parentElement;
      if (!pe) return;

      let translated = null;

      // 1. Static Site UI / Filter / Button / Category Dictionary (1315+ terms)
      translated = i18n.translateSiteLabel(trimmed);

      // 2. Dynamic Sentence Patterns (Showing X Results, ~b/o, Item Level: X, X uses remaining, Requires ...)
      if (!translated) {
        translated = this._matchDynamicPatterns(trimmed, i18n);
      }

      // 3. Item Header / Base Name / Magic Partial Base Name
      if (!translated && pe.closest(ITEM_HEADER_SEL)) {
        translated = i18n.translateName(trimmed);
      }

      // 4. Mod Line inside Item Card / Popup (data-field statId -> multiline -> skeleton -> loose)
      if (!translated) {
        const dfEl = pe.closest('[data-field]');
        const modBox = dfEl || pe.closest(ITEM_MOD_SEL);
        if (modBox) {
          const df = dfEl ? (dfEl.getAttribute('data-field') || '') : '';
          translated = i18n.translateModLine(trimmed, df);
        }
      }

      // 5. Fallback inside Item Card / Result Row for untagged mod lines or base names
      if (!translated && pe.closest(ITEM_CARD_SEL)) {
        translated = i18n.translateModLine(trimmed, '') || i18n.translateName(trimmed);
      }

      if (translated && translated !== trimmed) {
        if (!this.orig.has(node)) this.orig.set(node, raw);
        const out = raw.replace(trimmed, translated);
        if (node.nodeValue !== out) node.nodeValue = out;
      }
    }

    _translatePlaceholders() {
      const i18n = window.NexusI18nEngine;
      const inputs = document.querySelectorAll('input[placeholder]');
      for (let i = 0; i < inputs.length; i++) {
        const el = inputs[i];
        if (this._isInsideHud(el)) continue;
        if (!this.phOrig.has(el)) this.phOrig.set(el, el.getAttribute('placeholder') || '');
        const raw = this.phOrig.get(el);
        const out = i18n.translateSiteLabel(raw);
        if (out && el.getAttribute('placeholder') !== out) {
          el.setAttribute('placeholder', out);
        }
      }
    }
  }

  window.NexusDomTranslator = new DomTranslator();
})();
