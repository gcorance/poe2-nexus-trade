/**
 * POE2 Nexus Trade - Smart Context-Aware Calculation & Sorting Engine (v1.3.6)
 * Features:
 *  - Dual-mode calculation controlled by 2 live checkboxes:
 *      1) excludeSockets (不考虑镶嵌物 / 剔除符文与灵魂核心)
 *      2) normalizeQ20   (未腐化装备统一折算至 20% 品质)
 *  - Supports POE2 [Bracketed] markup, separate Fire/Cold/Lightning properties,
 *    EN/zh-CN/zh-TW localized property & mod strings, and item.extended fallback
 *  - Auto-detects loaded search result item types and exposes ONLY relevant sort metrics
 *  - Single-reflow DocumentFragment O(N log N) DOM sorter
 */
(() => {
  'use strict';

  const CURRENCY_WEIGHT = {
    mirror: 50000, divine: 100, annul: 12, chance: 4,
    chaos: 3, exalted: 1, regal: 0.4, alchemy: 0.3, vaal: 0.5
  };

  function cleanPropName(raw) {
    return String(raw || '')
      .replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$1 $2')
      .replace(/[\[\]:：]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function extractModText(raw) {
    if (typeof raw === 'string') return raw;
    if (raw && typeof raw === 'object') return String(raw.description || raw.text || raw.mod || '');
    return '';
  }

  function cleanModLine(raw) {
    return extractModText(raw)
      .replace(/\[[^\]|]+\|([^\]]+)\]/g, '$1')
      .replace(/[\[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Exact official POE2 resistance stat bare IDs (100% language & wording independent)
  const RES_STAT_EFFECTS = {
    stat_3372524247: ['fire'],
    stat_4220027924: ['cold'],
    stat_1671376347: ['lightning'],
    stat_2923486259: ['chaos'],
    stat_2901986750: ['fire', 'cold', 'lightning'],
    stat_2915988346: ['fire', 'cold'],
    stat_3441501978: ['fire', 'lightning'],
    stat_4277795662: ['cold', 'lightning'],
    stat_378817135: ['fire', 'chaos'],
    stat_3393628375: ['cold', 'chaos'],
    stat_3465022881: ['lightning', 'chaos'],
    // Bonded rune resistances
    stat_2566210581: ['fire'],
    stat_3448627618: ['cold'],
    stat_3294435116: ['lightning'],
    stat_3351086592: ['chaos'],
    stat_953010920: ['fire', 'cold', 'lightning']
  };

  function parseResistancesFromHashes(item) {
    const mk = () => ({ fire: 0, cold: 0, lightning: 0, chaos: 0, ele: 0, total: 0 });
    const noSock = mk();
    const rune = mk();
    const hashes = item?.extended?.hashes;
    if (!hashes || typeof hashes !== 'object') return { noSock, rune, matched: false };

    const extMods = item?.extended?.mods || {};
    let matched = false;

    for (const [bucket, entries] of Object.entries(hashes)) {
      if (!Array.isArray(entries)) continue;
      const isRuneBucket = bucket === 'rune' || bucket === 'socketed';
      const target = isRuneBucket ? rune : noSock;
      const modLines = Array.isArray(item[`${bucket}Mods`]) ? item[`${bucket}Mods`] : [];
      const bucketExtMods = Array.isArray(extMods[bucket]) ? extMods[bucket] : [];

      for (let i = 0; i < entries.length; i++) {
        const pair = entries[i];
        if (!Array.isArray(pair) || !pair[0]) continue;
        const fullHash = String(pair[0]);
        const bare = fullHash.includes('.') ? fullHash.split('.')[1] : fullHash;
        const channels = RES_STAT_EFFECTS[bare];
        if (!channels) continue;

        let val = null;
        const idxArr = Array.isArray(pair[1]) ? pair[1] : [];
        // Try reading rolled number from extended.mods magnitudes or item.<bucket>Mods line
        for (let k = 0; k < idxArr.length; k++) {
          const idx = idxArr[k];
          if (typeof idx === 'number' && modLines[idx]) {
            const line = cleanModLine(modLines[idx]);
            const m = line.match(/([+-]?\d+(?:\.\d+)?)%/);
            if (m) { val = parseFloat(m[1]); break; }
          }
        }
        if (val === null) {
          for (let k = 0; k < idxArr.length; k++) {
            const mObj = bucketExtMods[idxArr[k]];
            const mags = mObj && Array.isArray(mObj.magnitudes) ? mObj.magnitudes : [];
            const mag = mags.find((x) => x && String(x.hash || '').endsWith(bare));
            if (mag && mag.min != null) {
              const mn = parseFloat(mag.min), mx = parseFloat(mag.max ?? mag.min);
              if (!Number.isNaN(mn)) { val = Number.isNaN(mx) ? mn : Math.round((mn + mx) / 2); break; }
            }
          }
        }
        if (val !== null && !Number.isNaN(val)) {
          matched = true;
          for (let c = 0; c < channels.length; c++) target[channels[c]] += val;
        }
      }
    }

    noSock.ele = noSock.fire + noSock.cold + noSock.lightning;
    noSock.total = noSock.ele + noSock.chaos;
    rune.ele = rune.fire + rune.cold + rune.lightning;
    rune.total = rune.ele + rune.chaos;
    return { noSock, rune, matched };
  }

  function parseResistancesFromPseudo(pseudoMods) {
    let ele = 0, chaos = 0, total = 0;
    if (!Array.isArray(pseudoMods)) return { ele, chaos, total };
    for (let i = 0; i < pseudoMods.length; i++) {
      const line = cleanModLine(pseudoMods[i]);
      let m;
      if ((m = line.match(/([+-]?\d+)%\s*total\s+(?:to\s+)?Elemental\s+Resistance/i))
        || (m = line.match(/([+-]?\d+)%\s*(?:总|總)元素抗性/))) {
        ele = Math.max(ele, parseInt(m[1], 10));
      } else if ((m = line.match(/([+-]?\d+)%\s*total\s+(?:to\s+)?Chaos\s+Resistance/i))
        || (m = line.match(/([+-]?\d+)%\s*(?:总|總)混沌抗性/))) {
        chaos = Math.max(chaos, parseInt(m[1], 10));
      } else if ((m = line.match(/([+-]?\d+)%\s*total\s+Resistance\b/i))
        || (m = line.match(/([+-]?\d+)%\s*(?:总|總)抗性/))) {
        total = Math.max(total, parseInt(m[1], 10));
      }
    }
    if (total > 0 && ele === 0 && chaos >= 0) ele = Math.max(0, total - chaos);
    if (total === 0 && (ele > 0 || chaos > 0)) total = ele + chaos;
    return { ele, chaos, total };
  }

  function parsePropNumber(prop) {
    if (!prop || !Array.isArray(prop.values) || !prop.values[0]) return 0;
    const raw = String(prop.values[0][0] || '').replace(/,/g, '');
    const m = raw.match(/(-?\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : 0;
  }

  function parseDamageRange(str) {
    const m = String(str || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*[-–~至]\s*(\d+(?:\.\d+)?)/);
    if (!m) return { min: 0, max: 0 };
    return { min: parseFloat(m[1]), max: parseFloat(m[2]) };
  }

  function addDamageRange(target, rng) {
    target.min += rng.min || 0;
    target.max += rng.max || 0;
  }

  function parseResistancesFromMods(mods) {
    let fire = 0, cold = 0, lightning = 0, chaos = 0;
    if (!Array.isArray(mods)) return { fire, cold, lightning, chaos, ele: 0, total: 0 };
    for (let i = 0; i < mods.length; i++) {
      const line = cleanModLine(mods[i]);
      if (!line || /maximum|上限|穿透|penetrate|minion|召唤|召喚|ally|友军|友軍|partner|伙伴/i.test(line)) continue;
      let m;
      // All Elemental Resistances (EN / CN / TW)
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?all Elemental Resistances?/i))
        || (m = line.match(/(?:所有|全)元素抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:所有|全)?元素抗性/))) {
        const v = parseInt(m[1], 10); fire += v; cold += v; lightning += v; continue;
      }
      // Dual Elemental Resistances
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Fire and Cold Resistances?/i))
        || (m = line.match(/火焰(?:与|與|和)(?:冰霜|冰冷)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰(?:与|與|和)(?:冰霜|冰冷)抗性/))) {
        const v = parseInt(m[1], 10); fire += v; cold += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Fire and Lightning Resistances?/i))
        || (m = line.match(/火焰(?:与|與|和)(?:闪电|閃電)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰(?:与|與|和)(?:闪电|閃電)抗性/))) {
        const v = parseInt(m[1], 10); fire += v; lightning += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Cold and Lightning Resistances?/i))
        || (m = line.match(/(?:冰霜|冰冷)(?:与|與|和)(?:闪电|閃電)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:冰霜|冰冷)(?:与|與|和)(?:闪电|閃電)抗性/))) {
        const v = parseInt(m[1], 10); cold += v; lightning += v; continue;
      }
      // Dual Elemental + Chaos Resistances (Desecrated / Hybrid mods)
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Fire and Chaos Resistances?/i))
        || (m = line.match(/火焰(?:与|與|和)混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰(?:与|與|和)混沌抗性/))) {
        const v = parseInt(m[1], 10); fire += v; chaos += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Cold and Chaos Resistances?/i))
        || (m = line.match(/(?:冰霜|冰冷)(?:与|與|和)混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:冰霜|冰冷)(?:与|與|和)混沌抗性/))) {
        const v = parseInt(m[1], 10); cold += v; chaos += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Lightning and Chaos Resistances?/i))
        || (m = line.match(/(?:闪电|閃電)(?:与|與|和)混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:闪电|閃電)(?:与|與|和)混沌抗性/))) {
        const v = parseInt(m[1], 10); lightning += v; chaos += v; continue;
      }
      // Single Resistances
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Fire Resistances?/i))
        || (m = line.match(/火焰抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰抗性/))) fire += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Cold Resistances?/i))
        || (m = line.match(/(?:冰霜|冰冷)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:冰霜|冰冷)抗性/))) cold += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Lightning Resistances?/i))
        || (m = line.match(/(?:闪电|閃電)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:闪电|閃電)抗性/))) lightning += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)%\s*(?:to\s+)?Chaos Resistances?/i))
        || (m = line.match(/混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*混沌抗性/))) chaos += parseInt(m[1], 10);
    }
    const ele = fire + cold + lightning;
    return { fire, cold, lightning, chaos, ele, total: ele + chaos };
  }

  function sumDefenseIncPct(mods) {
    let armour = 0, evasion = 0, es = 0, ward = 0;
    if (!Array.isArray(mods)) return { armour, evasion, es, ward };
    for (let i = 0; i < mods.length; i++) {
      const line = cleanModLine(mods[i]);
      const mEn = line.match(/(\d+)%\s*increased\s+([^.,]+)/i);
      if (mEn) {
        const v = parseInt(mEn[1], 10);
        const target = mEn[2].toLowerCase();
        if (target.includes('armour') || target.includes('armor')) armour += v;
        if (target.includes('evasion')) evasion += v;
        if (target.includes('energy shield')) es += v;
        if (target.includes('ward')) ward += v;
        continue;
      }
      const mZh = line.match(/(?:增加|提高)\s*(\d+)%|(\d+)%/);
      if (mZh && /(?:增加|提高)/.test(line)) {
        const v = parseInt(mZh[1] || mZh[2], 10);
        if (/护甲|護甲/.test(line)) armour += v;
        if (/闪避|閃避/.test(line)) evasion += v;
        if (/能量护盾|能量護盾/.test(line)) es += v;
        if (/结界|結界|防卫|防衛/.test(line)) ward += v;
      }
    }
    return { armour, evasion, es, ward };
  }

  function parseWeaponModContributions(mods) {
    let physIncPct = 0, apsIncPct = 0;
    const flatPhys = { min: 0, max: 0 }, flatFire = { min: 0, max: 0 };
    const flatCold = { min: 0, max: 0 }, flatLight = { min: 0, max: 0 }, flatChaos = { min: 0, max: 0 };
    if (!Array.isArray(mods)) return { physIncPct, apsIncPct, flatPhys, flatFire, flatCold, flatLight, flatChaos };
    for (let i = 0; i < mods.length; i++) {
      const line = cleanModLine(mods[i]);
      let m;
      // % increased Physical Damage (EN / CN / TW)
      if ((m = line.match(/(\d+)%\s*increased Physical Damage/i))
        || (m = line.match(/(?:增加|提高)\s*(\d+)%\s*物理(?:伤害|傷害)/))
        || (m = line.match(/物理(?:伤害|傷害)(?:提高|增加)\s*(\d+)%/))) {
        physIncPct += parseInt(m[1], 10);
      }
      // % increased Attack Speed (EN / CN / TW)
      if ((m = line.match(/(\d+)%\s*increased Attack Speed/i))
        || (m = line.match(/(?:增加|提高)\s*(\d+)%\s*(?:攻击|攻擊)速度/))
        || (m = line.match(/(?:攻击|攻擊)速度(?:提高|增加)\s*(\d+)%/))) {
        apsIncPct += parseInt(m[1], 10);
      }
      // Flat Added Damage (EN / CN / TW)
      if ((m = line.match(/Adds (\d+) to (\d+) Physical Damage/i))
        || (m = line.match(/附加\s*(\d+)\s*(?:至|-|到)\s*(\d+)\s*点?物理(?:伤害|傷害)/))) {
        flatPhys.min += +m[1]; flatPhys.max += +m[2];
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Fire Damage/i))
        || (m = line.match(/附加\s*(\d+)\s*(?:至|-|到)\s*(\d+)\s*点?火焰(?:伤害|傷害)/))) {
        flatFire.min += +m[1]; flatFire.max += +m[2];
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Cold Damage/i))
        || (m = line.match(/附加\s*(\d+)\s*(?:至|-|到)\s*(\d+)\s*点?(?:冰霜|冰冷)(?:伤害|傷害)/))) {
        flatCold.min += +m[1]; flatCold.max += +m[2];
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Lightning Damage/i))
        || (m = line.match(/附加\s*(\d+)\s*(?:至|-|到)\s*(\d+)\s*点?(?:闪电|閃電)(?:伤害|傷害)/))) {
        flatLight.min += +m[1]; flatLight.max += +m[2];
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Chaos Damage/i))
        || (m = line.match(/附加\s*(\d+)\s*(?:至|-|到)\s*(\d+)\s*点?混沌(?:伤害|傷害)/))) {
        flatChaos.min += +m[1]; flatChaos.max += +m[2];
      }
    }
    return { physIncPct, apsIncPct, flatPhys, flatFire, flatCold, flatLight, flatChaos };
  }

  class CalcEngine {
    constructor() {
      this.metricsById = new Map();
      this.originalOrder = [];
      this.activeSort = 'default';
      this.excludeSockets = true;  // Checkbox 1: 不考虑镶嵌物
      this.normalizeQ20 = true;    // Checkbox 2: 统一折算至 20% 品质
      this.searchId = '';
      this.searchTotal = 0;
      this.allResultIds = [];
      this.searchGeneration = 0;
      this.requestedLimit = 60;
      this.rankLimit = 0;
      this.batch = { running: false, aborted: false, target: 0, loaded: 0, message: '' };
      try {
        const savedLimit = Number(localStorage.getItem('poe2-nexus-calc-limit'));
        if (Number.isFinite(savedLimit) && savedLimit >= 1) {
          this.requestedLimit = Math.min(100, Math.floor(savedLimit));
        }
      } catch (_) {}
    }

    reset() {
      this.metricsById.clear();
      this.originalOrder = [];
      this.activeSort = 'default';
      this.rankLimit = 0;
      if (this.batch) this.batch.aborted = true;
    }

    onSearchCaptured(payload = {}) {
      this.reset();
      this.searchGeneration += 1;
      this.searchId = String(payload.id || '');
      this.allResultIds = Array.isArray(payload.result) ? payload.result.slice() : [];
      this.searchTotal = Number(payload.total) || this.allResultIds.length;
      this.batch = { running: false, aborted: false, target: 0, loaded: 0, message: '' };
    }

    getAvailableLimit() {
      return Math.min(100, this.allResultIds.length);
    }

    setRequestedLimit(value) {
      let n = Math.floor(Number(value));
      if (!Number.isFinite(n) || n < 1) n = this.requestedLimit || 60;
      n = Math.max(1, Math.min(100, n));
      this.requestedLimit = n;
      try { localStorage.setItem('poe2-nexus-calc-limit', String(n)); } catch (_) {}
      return n;
    }

    getRecommendedSortKey() {
      const opt = this.getContextSortOptions().find((o) => o.key !== 'default' && o.key !== 'priceAsc');
      return opt ? opt.key : 'default';
    }

    evaluateEntry(entry) {
      if (!entry || !entry.id || !entry.item) return null;
      const item = entry.item;
      const props = Array.isArray(item.properties) ? item.properties : [];
      const ext = item.extended || {};

      const nonRuneMods = [];
      for (const [k, v] of Object.entries(item)) {
        if (!Array.isArray(v) || !k.endsWith('Mods')) continue;
        if (k === 'runeMods' || k === 'pseudoMods' || k === 'logbookMods' || k === 'ultimatumMods') continue;
        for (let mi = 0; mi < v.length; mi++) nonRuneMods.push(v[mi]);
      }
      const runeMods = Array.isArray(item.runeMods) ? [...item.runeMods] : [];
      if (Array.isArray(item.socketedItems)) {
        for (let si = 0; si < item.socketedItems.length; si++) {
          const sIt = item.socketedItems[si];
          if (sIt && Array.isArray(sIt.explicitMods)) {
            for (let mi = 0; mi < sIt.explicitMods.length; mi++) runeMods.push(sIt.explicitMods[mi]);
          }
        }
      }
      const socketedCount = Array.isArray(item.socketedItems) ? item.socketedItems.length : 0;
      const hasRunes = runeMods.length > 0 || socketedCount > 0;
      const corrupted = Boolean(item.corrupted);

      let quality = 0;
      let dispArmour = 0, dispEvasion = 0, dispEs = 0, dispWard = 0, dispAps = 0, dispCrit = 0;
      const dispPhys = { min: 0, max: 0 }, dispFire = { min: 0, max: 0 };
      const dispCold = { min: 0, max: 0 }, dispLight = { min: 0, max: 0 }, dispChaos = { min: 0, max: 0 };

      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const name = cleanPropName(p.name);
        if (!name) continue;
        if (name === 'quality' || name === '品质' || name === '品質') {
          quality = parsePropNumber(p);
        } else if (name === 'armour' || name === 'armor' || name === '护甲' || name === '護甲') {
          dispArmour = parsePropNumber(p);
        } else if (name.includes('evasion') || name.includes('闪避') || name.includes('閃避')) {
          dispEvasion = parsePropNumber(p);
        } else if (name.includes('energy shield') || name.includes('能量护盾') || name.includes('能量護盾')) {
          dispEs = parsePropNumber(p);
        } else if (name === 'ward' || name === '结界' || name === '結界' || name === '防卫' || name === '防衛') {
          dispWard = parsePropNumber(p);
        } else if (name.includes('attacks per second') || name.includes('每秒攻击') || name.includes('每秒攻擊')) {
          dispAps = parsePropNumber(p);
        } else if (name.includes('critical') || name.includes('暴击') || name.includes('暴擊')) {
          dispCrit = parsePropNumber(p);
        } else if ((name.includes('physical damage') || name.includes('物理伤害') || name.includes('物理傷害')) && p.values?.[0]) {
          addDamageRange(dispPhys, parseDamageRange(p.values[0][0]));
        } else if ((name.includes('fire damage') || name.includes('火焰伤害') || name.includes('火焰傷害')) && p.values?.[0]) {
          addDamageRange(dispFire, parseDamageRange(p.values[0][0]));
        } else if ((name.includes('cold damage') || name.includes('冰霜伤害') || name.includes('冰冷傷害')) && p.values?.[0]) {
          addDamageRange(dispCold, parseDamageRange(p.values[0][0]));
        } else if ((name.includes('lightning damage') || name.includes('闪电伤害') || name.includes('閃電傷害')) && p.values?.[0]) {
          addDamageRange(dispLight, parseDamageRange(p.values[0][0]));
        } else if ((name.includes('chaos damage') || name.includes('混沌伤害') || name.includes('混沌傷害')) && p.values?.[0]) {
          addDamageRange(dispChaos, parseDamageRange(p.values[0][0]));
        } else if ((name.includes('elemental damage') || name.includes('元素伤害') || name.includes('元素傷害')) && Array.isArray(p.values)) {
          for (let v = 0; v < p.values.length; v++) {
            const [valStr, typeCode] = p.values[v];
            const rng = parseDamageRange(valStr);
            if (typeCode === 4) addDamageRange(dispFire, rng);
            else if (typeCode === 5) addDamageRange(dispCold, rng);
            else if (typeCode === 6) addDamageRange(dispLight, rng);
            else addDamageRange(dispFire, rng);
          }
        }
      }

      // Fallback to official item.extended defense values if property parsing missed them
      if (dispArmour <= 0 && Number(ext.ar) > 0) dispArmour = Number(ext.ar);
      if (dispEvasion <= 0 && Number(ext.ev) > 0) dispEvasion = Number(ext.ev);
      if (dispEs <= 0 && Number(ext.es) > 0) dispEs = Number(ext.es);

      const qFactorCur = 1 + quality / 100;
      const targetQ20 = corrupted ? quality : Math.max(quality, 20);
      const qFactor20 = 1 + targetQ20 / 100;
      const qRatio20 = qFactor20 / (qFactorCur || 1);

      // 1. Resistances (Layer 1: extended.hashes -> Layer 2: mod text regex -> Layer 3: pseudoMods fallback)
      const resTextNoSock = parseResistancesFromMods(nonRuneMods);
      const resTextRune = parseResistancesFromMods(runeMods);
      const resHash = parseResistancesFromHashes(item);
      const resNoSock = (resHash.matched && resHash.noSock.total >= resTextNoSock.total) ? resHash.noSock : resTextNoSock;
      const resRune = (resHash.matched && resHash.rune.total >= resTextRune.total) ? resHash.rune : resTextRune;
      if (resNoSock.total === 0 && resRune.total === 0 && Array.isArray(item.pseudoMods) && item.pseudoMods.length) {
        const pRes = parseResistancesFromPseudo(item.pseudoMods);
        if (pRes.total > 0) {
          resNoSock.ele = pRes.ele;
          resNoSock.chaos = pRes.chaos;
          resNoSock.total = pRes.total;
        }
      }

      // 2. Defenses (noSocket vs withSocket, cur vs q20)
      const defModPct = sumDefenseIncPct(nonRuneMods);
      const defRunePct = sumDefenseIncPct(runeMods);

      const calcDef = (disp, modPct, runePct) => {
        if (disp <= 0) return { nsCur: 0, nsQ20: 0, wsCur: 0, wsQ20: 0 };
        const totalMult = (1 + (modPct + runePct) / 100) * qFactorCur;
        const rawBase = disp / (totalMult || 1);
        return {
          nsCur: Math.round(rawBase * (1 + modPct / 100) * qFactorCur),
          nsQ20: Math.round(rawBase * (1 + modPct / 100) * qFactor20),
          wsCur: Math.round(disp),
          wsQ20: Math.round(disp * qRatio20)
        };
      };

      const armour = calcDef(dispArmour, defModPct.armour, defRunePct.armour);
      const evasion = calcDef(dispEvasion, defModPct.evasion, defRunePct.evasion);
      const es = calcDef(dispEs, defModPct.es, defRunePct.es);
      const ward = calcDef(dispWard, defModPct.ward, defRunePct.ward);

      // 3. Weapon DPS & DPH (noSocket vs withSocket, cur vs q20)
      const wMod = parseWeaponModContributions(nonRuneMods);
      const wRune = parseWeaponModContributions(runeMods);

      const hasPropWeapon = dispAps > 0 && (dispPhys.max > 0 || dispFire.max > 0 || dispCold.max > 0 || dispLight.max > 0 || dispChaos.max > 0);
      const extDps = Number(ext.dps) || 0;
      const extPdps = Number(ext.pdps) || 0;
      const extEdps = Number(ext.edps) || 0;

      const buildWeapon = (stripRunes) => {
        if (!hasPropWeapon) {
          if (extDps > 0 || extPdps > 0 || extEdps > 0) {
            const pDps = extPdps;
            const pDpsQ20 = extPdps * qRatio20;
            const eDps = extEdps;
            const cDps = Math.max(0, extDps - extPdps - extEdps);
            const totalDps = extDps || (pDps + eDps + cDps);
            const totalDpsQ20 = pDpsQ20 + eDps + cDps;
            const apsEff = dispAps > 0 ? dispAps : 1;
            return {
              pDps: +pDps.toFixed(1), pDpsQ20: +pDpsQ20.toFixed(1),
              eDps: +eDps.toFixed(1), cDps: +cDps.toFixed(1),
              totalDps: +totalDps.toFixed(1), totalDpsQ20: +totalDpsQ20.toFixed(1),
              pDph: +(pDps / apsEff).toFixed(1), pDphQ20: +(pDpsQ20 / apsEff).toFixed(1),
              eDph: +(eDps / apsEff).toFixed(1),
              totalDph: +(totalDps / apsEff).toFixed(1), totalDphQ20: +(totalDpsQ20 / apsEff).toFixed(1),
              aps: +dispAps.toFixed(2), crit: +dispCrit.toFixed(2)
            };
          }
          return { pDps: 0, pDpsQ20: 0, eDps: 0, cDps: 0, totalDps: 0, totalDpsQ20: 0, pDph: 0, pDphQ20: 0, eDph: 0, totalDph: 0, totalDphQ20: 0, aps: 0, crit: 0 };
        }
        let aps = dispAps;
        if (stripRunes && wRune.apsIncPct > 0) {
          const baseAps = dispAps / (1 + (wMod.apsIncPct + wRune.apsIncPct) / 100);
          aps = baseAps * (1 + wMod.apsIncPct / 100);
        }

        const dispPhysAvg = (dispPhys.min + dispPhys.max) / 2;
        let pDph = 0, pDphQ20 = 0;
        if (dispPhysAvg > 0) {
          if (stripRunes) {
            const totalPhysMult = (1 + (wMod.physIncPct + wRune.physIncPct) / 100) * qFactorCur;
            const rawPhysAvg = Math.max(0, dispPhysAvg / (totalPhysMult || 1) - (wRune.flatPhys.min + wRune.flatPhys.max) / 2);
            pDph = rawPhysAvg * (1 + wMod.physIncPct / 100) * qFactorCur;
            pDphQ20 = rawPhysAvg * (1 + wMod.physIncPct / 100) * qFactor20;
          } else {
            pDph = dispPhysAvg;
            pDphQ20 = dispPhysAvg * qRatio20;
          }
        }

        const subFlat = (dispR, runeF) => {
          const avg = (dispR.min + dispR.max) / 2;
          return stripRunes ? Math.max(0, avg - (runeF.min + runeF.max) / 2) : avg;
        };
        const eDph = subFlat(dispFire, wRune.flatFire) + subFlat(dispCold, wRune.flatCold) + subFlat(dispLight, wRune.flatLight);
        const cDph = subFlat(dispChaos, wRune.flatChaos);

        const pDps = pDph * aps;
        const pDpsQ20 = pDphQ20 * aps;
        const eDps = eDph * aps;
        const cDps = cDph * aps;
        const totalDph = pDph + eDph + cDph;
        const totalDphQ20 = pDphQ20 + eDph + cDph;

        return {
          pDps: +pDps.toFixed(1), pDpsQ20: +pDpsQ20.toFixed(1),
          eDps: +eDps.toFixed(1), cDps: +cDps.toFixed(1),
          totalDps: +(pDps + eDps + cDps).toFixed(1),
          totalDpsQ20: +(pDpsQ20 + eDps + cDps).toFixed(1),
          pDph: +pDph.toFixed(1), pDphQ20: +pDphQ20.toFixed(1),
          eDph: +eDph.toFixed(1),
          totalDph: +totalDph.toFixed(1),
          totalDphQ20: +totalDphQ20.toFixed(1),
          aps: +aps.toFixed(2),
          crit: +dispCrit.toFixed(2)
        };
      };

      const wNS = buildWeapon(true);
      const wWS = buildWeapon(false);

      const priceObj = entry.listing?.price;
      const priceScore = priceObj && typeof priceObj.amount === 'number'
        ? priceObj.amount * (CURRENCY_WEIGHT[priceObj.currency] || 1)
        : Number.MAX_SAFE_INTEGER;

      const record = {
        id: entry.id,
        name: [item.name, item.typeLine].filter(Boolean).join(' ').trim() || item.baseType || '未命名物品',
        typeLine: item.typeLine || item.baseType || '',
        rarity: item.rarity || '',
        icon: item.icon || '',
        account: entry.listing?.account?.name || '',
        quality, targetQ20, corrupted, hasRunes, socketedCount,
        priceScore,
        priceText: priceObj ? `${priceObj.amount} ${priceObj.currency}` : '-',
        isWeapon: wWS.totalDps > 0,
        isArmour: (armour.wsCur + evasion.wsCur + es.wsCur + ward.wsCur) > 0,
        hasArmourVal: armour.wsCur > 0,
        hasEvasion: evasion.wsCur > 0,
        hasEs: es.wsCur > 0,
        hasRes: (resNoSock.total + resRune.total) > 0,
        hasEleRes: (resNoSock.ele + resRune.ele) > 0,
        hasChaosRes: (resNoSock.chaos + resRune.chaos) > 0,
        noSocket: {
          armourCur: armour.nsCur, armourQ20: armour.nsQ20,
          evasionCur: evasion.nsCur, evasionQ20: evasion.nsQ20,
          esCur: es.nsCur, esQ20: es.nsQ20,
          totalDefCur: armour.nsCur + evasion.nsCur + es.nsCur + ward.nsCur,
          totalDefQ20: armour.nsQ20 + evasion.nsQ20 + es.nsQ20 + ward.nsQ20,
          eleRes: resNoSock.ele, chaosRes: resNoSock.chaos, allRes: resNoSock.total,
          ...wNS
        },
        withSocket: {
          armourCur: armour.wsCur, armourQ20: armour.wsQ20,
          evasionCur: evasion.wsCur, evasionQ20: evasion.wsQ20,
          esCur: es.wsCur, esQ20: es.wsQ20,
          totalDefCur: armour.wsCur + evasion.wsCur + es.wsCur + ward.wsCur,
          totalDefQ20: armour.wsQ20 + evasion.wsQ20 + es.wsQ20 + ward.wsQ20,
          eleRes: resNoSock.ele + resRune.ele,
          chaosRes: resNoSock.chaos + resRune.chaos,
          allRes: resNoSock.total + resRune.total,
          ...wWS
        }
      };

      if (!this.metricsById.has(entry.id)) this.originalOrder.push(entry.id);
      this.metricsById.set(entry.id, record);
      return record;
    }

    /**
     * Resolve effective display & sort numbers for an item based on the 2 live checkboxes
     */
    getActiveView(itemId) {
      const rec = this.metricsById.get(itemId);
      if (!rec) return null;
      const src = this.excludeSockets ? rec.noSocket : rec.withSocket;
      const q20 = this.normalizeQ20;
      return {
        id: rec.id,
        name: rec.name,
        typeLine: rec.typeLine,
        rarity: rec.rarity,
        icon: rec.icon,
        account: rec.account,
        isWeapon: rec.isWeapon,
        isArmour: rec.isArmour,
        hasRunes: rec.hasRunes,
        socketedCount: rec.socketedCount,
        priceScore: rec.priceScore,
        priceText: rec.priceText,
        totalDps: q20 ? src.totalDpsQ20 : src.totalDps,
        pDps: q20 ? src.pDpsQ20 : src.pDps,
        eDps: src.eDps,
        totalDph: q20 ? src.totalDphQ20 : src.totalDph,
        pDph: q20 ? src.pDphQ20 : src.pDph,
        aps: src.aps || 0,
        crit: src.crit || 0,
        armour: q20 ? src.armourQ20 : src.armourCur,
        evasion: q20 ? src.evasionQ20 : src.evasionCur,
        es: q20 ? src.esQ20 : src.esCur,
        totalDef: q20 ? src.totalDefQ20 : src.totalDefCur,
        totalEleRes: src.eleRes,
        chaosRes: src.chaosRes,
        totalAllRes: src.allRes
      };
    }

    _metricValue(view, key) {
      if (!view) return key === 'priceAsc' ? Number.MAX_SAFE_INTEGER : 0;
      if (key === 'priceAsc') {
        const price = Number(view.priceScore);
        return Number.isFinite(price) ? price : Number.MAX_SAFE_INTEGER;
      }
      const value = Number(view[key]);
      return Number.isFinite(value) ? value : 0;
    }

    _compareViews(a, b, key, origRank) {
      if (!a || !b) return a ? -1 : (b ? 1 : 0);
      const rankA = origRank?.get(a.id) ?? 1e9;
      const rankB = origRank?.get(b.id) ?? 1e9;
      if (key === 'default') return rankA - rankB;
      const vA = this._metricValue(a, key);
      const vB = this._metricValue(b, key);
      if (key === 'priceAsc') return (vA - vB) || (rankA - rankB);
      return (vB - vA) || (rankA - rankB);
    }

    _annotatePriceTiers(views, metricKey, origRank) {
      const eligible = views.filter((v) => this._metricValue(v, metricKey) > 0);
      const tierCount = Math.min(4, eligible.length);
      const ranked = eligible.slice().sort((a, b) => {
        return (this._metricValue(b, metricKey) - this._metricValue(a, metricKey))
          || ((origRank?.get(a.id) ?? 1e9) - (origRank?.get(b.id) ?? 1e9));
      });
      ranked.forEach((v, i) => {
        v.tier = Math.floor(i * tierCount / ranked.length) + 1;
      });
      for (const v of views) {
        v.tierMetric = metricKey;
        v.tierCount = tierCount;
        if (!eligible.includes(v)) v.tier = 0;
      }

      for (let tier = 1; tier <= tierCount; tier++) {
        const group = eligible.filter((v) => v.tier === tier);
        const priced = group
          .filter((v) => Number.isFinite(v.priceScore) && v.priceScore > 0 && v.priceScore < Number.MAX_SAFE_INTEGER)
          .slice()
          .sort((a, b) => a.priceScore - b.priceScore);
        if (priced.length < 3) continue;
        const mid = Math.floor(priced.length / 2);
        const median = priced.length % 2
          ? priced[mid].priceScore
          : (priced[mid - 1].priceScore + priced[mid].priceScore) / 2;
        if (!(median > 0)) continue;
        for (const v of group) {
          if (!Number.isFinite(v.priceScore) || v.priceScore <= 0 || v.priceScore >= Number.MAX_SAFE_INTEGER) continue;
          v.priceDiscountPct = Math.round((1 - v.priceScore / median) * 100);
          v.lowPrice = v.priceScore <= median * 0.8 && v.priceScore < median;
          v.tierMedianPrice = median;
        }
      }
    }

    /**
     * Snapshot for the ranked list. The list follows the selected data metric,
     * while price tiers are calculated inside a performance/data gradient
     * (the active metric, or the recommended metric for original/price sort).
     */
    getRankedViews(metricKey = this.activeSort, limit = 0) {
      const key = metricKey || 'default';
      let ids = this.allResultIds.length ? this.allResultIds.slice() : this.originalOrder.slice();
      if (limit > 0) ids = ids.slice(0, limit);
      const origRank = new Map(this.originalOrder.map((id, idx) => [id, idx]));
      const views = ids.map((id) => this.getActiveView(id)).filter(Boolean);
      views.sort((a, b) => this._compareViews(a, b, key, origRank));
      views.forEach((v, i) => { v.rank = i + 1; });

      const tierMetric = (key !== 'default' && key !== 'priceAsc') ? key : this.getRecommendedSortKey();
      for (const v of views) {
        v.tier = 0;
        v.tierCount = 0;
        v.lowPrice = false;
        v.priceDiscountPct = 0;
        v.tierMetric = tierMetric;
      }
      if (tierMetric && tierMetric !== 'default' && tierMetric !== 'priceAsc') {
        this._annotatePriceTiers(views, tierMetric, origRank);
      }
      return views;
    }

    /**
     * Context-aware sort options: only show metrics relevant to the actual search results!
     */
    getContextSortOptions() {
      const all = Array.from(this.metricsById.values());
      const hasWeapon = all.some((x) => x.isWeapon);
      const hasArmourVal = all.some((x) => x.hasArmourVal);
      const hasEvasion = all.some((x) => x.hasEvasion);
      const hasEs = all.some((x) => x.hasEs);
      const hasRes = all.some((x) => x.hasRes);
      const hasEleRes = all.some((x) => x.hasEleRes);
      const hasChaosRes = all.some((x) => x.hasChaosRes);
      const defTypeCount = [hasArmourVal, hasEvasion, hasEs].filter(Boolean).length;

      const tag = this.excludeSockets ? '净' : '含镶嵌';
      const qTag = this.normalizeQ20 ? '·20品' : '';

      const opts = [{ key: 'default', label: '默认排序' }];

      if (hasWeapon) {
        opts.push(
          { key: 'totalDps', label: `总 DPS (${tag}${qTag})` },
          { key: 'pDps', label: `物理 DPS (${tag}${qTag})` },
          { key: 'eDps', label: `元素 DPS (${tag})` },
          { key: 'totalDph', label: `总 DPH 单发 (${tag}${qTag})` },
          { key: 'pDph', label: `物理 DPH (${tag}${qTag})` },
          { key: 'aps', label: `攻击速度 (${tag})` },
          { key: 'crit', label: '暴击率' }
        );
      }

      if (hasEs) opts.push({ key: 'es', label: `能量护盾 (${tag}${qTag})` });
      if (hasEvasion) opts.push({ key: 'evasion', label: `闪避值 (${tag}${qTag})` });
      if (hasArmourVal) opts.push({ key: 'armour', label: `护甲值 (${tag}${qTag})` });
      if (defTypeCount >= 2) opts.push({ key: 'totalDef', label: `总防御值 (${tag}${qTag})` });

      if (hasRes) {
        opts.push({ key: 'totalAllRes', label: `总抗性 (${tag})` });
        if (hasEleRes) opts.push({ key: 'totalEleRes', label: `总元素抗性 (${tag})` });
        if (hasChaosRes) opts.push({ key: 'chaosRes', label: `总混沌抗性 (${tag})` });
      }

      opts.push({ key: 'priceAsc', label: '价格从低到高' });
      return opts;
    }

    sortResultDom(metricKey) {
      this.activeSort = metricKey || 'default';
      const container = document.querySelector('.results .resultset');
      if (!container) return 0;

      const rows = Array.from(container.querySelectorAll(':scope > .row[data-id]'));
      if (rows.length < 2) return rows.length;

      const origRank = new Map(this.originalOrder.map((id, idx) => [id, idx]));

      rows.sort((a, b) => {
        const idA = a.getAttribute('data-id');
        const idB = b.getAttribute('data-id');
        if (this.activeSort === 'default') {
          return (origRank.get(idA) ?? 99999) - (origRank.get(idB) ?? 99999);
        }
        const vA = this.getActiveView(idA);
        const vB = this.getActiveView(idB);
        return this._compareViews(vA, vB, this.activeSort, origRank);
      });

      const frag = document.createDocumentFragment();
      for (let i = 0; i < rows.length; i++) frag.appendChild(rows[i]);
      container.appendChild(frag);
      return rows.length;
    }
  }

  window.NexusCalcEngine = new CalcEngine();
})();
