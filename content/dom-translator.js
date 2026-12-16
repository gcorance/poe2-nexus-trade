/**
 * POE2 Nexus Trade - High-Performance Incremental DOM Translator
 * Modeled after DianJiangTai's zero-lag in-place text-node translation engine:
 *  - Translates POE2 item cards (.resultset .row, .itemBoxContent, .item-popup):
 *      * Item header names & base types (poe2-names.json / poe2-names-tw.json)
 *      * Mod lines via [data-field] statId + numeric backfill + skeleton fallback
 *      * Item properties, requirements, status badges, buttons, and placeholders
 *  - Preserves every original TextNode value in a Map so switching 简/繁/EN is
 *    instantaneous and 100% reversible WITHOUT refreshing the page!
 *  - Batched 100ms incremental MutationObserver + document.hidden pause + 20s GC.
 */
(() => {
  'use strict';

  // High-frequency POE2 Trade UI & Item Card static strings (zh-CN baseline; auto-converted for zh-TW)
  const SITE_CN = {
    // Item Card Properties & Requirements
    'armour': '护甲',
    'armour:': '护甲:',
    'evasion rating': '闪避值',
    'evasion rating:': '闪避值:',
    'evasion': '闪避值',
    'energy shield': '能量护盾',
    'energy shield:': '能量护盾:',
    'ward': '结界',
    'ward:': '结界:',
    'block chance': '格挡几率',
    'block chance:': '格挡几率:',
    'spirit': '精魂',
    'spirit:': '精魂:',
    'quality': '品质',
    'quality:': '品质:',
    'physical damage': '物理伤害',
    'physical damage:': '物理伤害:',
    'elemental damage': '元素伤害',
    'elemental damage:': '元素伤害:',
    'chaos damage': '混沌伤害',
    'chaos damage:': '混沌伤害:',
    'critical hit chance': '暴击几率',
    'critical hit chance:': '暴击几率:',
    'attacks per second': '每秒攻击次数',
    'attacks per second:': '每秒攻击次数:',
    'weapon range': '武器范围',
    'weapon range:': '武器范围:',
    'reload time': '装填时间',
    'reload time:': '装填时间:',
    'item level': '物品等级',
    'item level:': '物品等级:',
    'area level': '区域等级',
    'area level:': '区域等级:',
    'waystone tier': '换界石阶级',
    'waystone tier:': '换界石阶级:',
    'waystone drop chance': '换界石掉落几率',
    'waystone drop chance:': '换界石掉落几率:',
    'monster pack size': '怪物群大小',
    'item rarity': '物品稀有度',
    'item quantity': '物品数量',
    'charm slots': '护符槽位',
    'charm slots:': '护符槽位:',
    'requires': '需求',
    'requires:': '需求:',
    'level': '等级',
    'str': '力量',
    'dex': '敏捷',
    'int': '智慧',
    'corrupted': '已腐化',
    'unidentified': '未鉴定',
    'mirrored': '已复制',
    'split': '已分裂',
    'sanctified': '已祝圣',
    'sockets': '插槽',
    'stack size': '堆叠数量',
    'stack size:': '堆叠数量:',
    'gem level': '宝石等级',
    'mana cost': '魔力消耗',
    'cast time': '施法时间',
    'cooldown time': '冷却时间',
    'prefix modifier': '前缀',
    'suffix modifier': '后缀',
    'implicit': '基底',
    'fractured': '分裂',
    'enchant': '附魔',
    'desecrated': '渎灵',
    'augmented': '增幅',

    // Trade Controls, Buttons & Status
    'search': '搜索',
    'clear': '清空',
    'show filters': '展开筛选',
    'hide filters': '收起筛选',
    'search items...': '搜索物品名称 / 底材 (支持中英文)...',
    'add stat filter': '+ 添加词条筛选',
    'add stat group': '+ 添加词条组',
    'stat filters': '词条筛选',
    'type filters': '物品类型筛选',
    'equipment filters': '装备属性筛选',
    'requirements': '需求筛选',
    'endgame filters': '终局筛选',
    'miscellaneous': '杂项筛选',
    'trade filters': '交易筛选',
    'direct whisper': '直接私聊',
    'whisper': '私聊',
    'whispered': '已私聊',
    'travel to hideout': '前往藏身处',
    'verify': '验证物品',
    'copy item': '复制物品',
    'filter by item stats': '按此物品词条搜索',
    'exact price': '一口价',
    'exact price:': '一口价:',
    'asking price': '报价',
    'asking price:': '报价:',
    'fixed price': '固定价',
    'fixed price:': '固定价:',
    'online': '在线',
    'offline': '离线',
    'afk': '暂离',
    'in league': '当前赛季',
    'instant buyout': '即刻购买',
    'load more': '加载更多',
    'live search': '实时监控',
    'activate live search': '开启实时监控',
    'deactivate live search': '停止实时监控',
    'min': '最小',
    'max': '最大',
    'weight': '权重',
    'and': '与 (全部满足)',
    'not': '非 (排除)',
    'count': '计数 (满足N条)',
    'weighted sum': '加权总和',
    'any': '任意',
    'yes': '是',
    'no': '否',
    'normal': '普通',
    'magic': '魔法',
    'rare': '稀有',
    'unique': '传奇',
    'non-unique': '非传奇',
    'ign:': '角色名:',
    'listed': '上架于',
    'showing': '当前显示'
  };

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE', 'NOSCRIPT', 'SVG']);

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

      this.schedule(true);
    }

    _isInsideHud(node) {
      const el = node.nodeType === 3 ? node.parentElement : node;
      if (!el || !el.closest) return false;
      return Boolean(el.closest('#poe2-nexus-hud-host, .nexus-card-bar'));
    }

    /**
     * Restore all translated nodes back to original English, then re-translate if lang != 'en'
     */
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

      // Prune disconnected nodes every 20 seconds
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
        this._translateTextNode(root);
        return;
      }
      if (root.nodeType !== 1 || SKIP_TAGS.has(root.tagName) || this._isInsideHud(root)) return;

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (n) => {
          const pe = n.parentElement;
          if (!pe || SKIP_TAGS.has(pe.tagName)) return NodeFilter.FILTER_REJECT;
          if (pe.closest('#poe2-nexus-hud-host, .nexus-card-bar, .profile-link, .character-name')) {
            return NodeFilter.FILTER_REJECT;
          }
          const txt = n.nodeValue;
          if (!txt || !/[A-Za-z]/.test(txt)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      });

      let n;
      while ((n = walker.nextNode())) {
        this._translateTextNode(n);
      }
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

      // 1. Mod line inside item card / popup (with data-field or mod class)
      const modBox = pe.closest('.explicitMod, .implicitMod, .enchantMod, .fracturedMod, .runeMod, .desecratedMod, .craftedMod, .lc.s[data-field], [data-field^="stat."]');
      if (modBox) {
        const df = modBox.getAttribute('data-field') || '';
        translated = i18n.translateModLine(trimmed, df);
      }

      // 2. Item Header / Base Name / Unique Name
      if (!translated && pe.closest('.itemHeader, .itemName, .item-popup__header-line, .typeLine, .name')) {
        translated = i18n.translateName(trimmed);
      }

      // 3. Static Site / Property / Button Dictionary (case-insensitive)
      if (!translated) {
        const lower = trimmed.toLowerCase();
        if (SITE_CN[lower]) {
          translated = i18n.lang === 'zh-TW' ? i18n.toTraditional(SITE_CN[lower]) : SITE_CN[lower];
        } else if (i18n.lang === 'zh-TW' && i18n.twData?.en2tw?.[trimmed]) {
          translated = i18n.twData.en2tw[trimmed];
        }
      }

      // 4. Fallback inside .itemBoxContent / .item-popup for untagged mod lines or base names
      if (!translated && pe.closest('.itemBoxContent, .item-popup, .middle')) {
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
        const lower = raw.trim().toLowerCase();
        if (SITE_CN[lower]) {
          const out = i18n.lang === 'zh-TW' ? i18n.toTraditional(SITE_CN[lower]) : SITE_CN[lower];
          if (el.getAttribute('placeholder') !== out) el.setAttribute('placeholder', out);
        }
      }
    }
  }

  window.NexusDomTranslator = new DomTranslator();
})();
