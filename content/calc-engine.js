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

  function cleanModLine(raw) {
    return String(raw || '')
      .replace(/\[[^\]|]+\|([^\]]+)\]/g, '$1')
      .replace(/[\[\]]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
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
      if ((m = line.match(/([+-]?\d+)%\s*to all Elemental Resistances?/i))
        || (m = line.match(/(?:所有|全)元素抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:所有|全)?元素抗性/))) {
        const v = parseInt(m[1], 10); fire += v; cold += v; lightning += v; continue;
      }
      // Dual Elemental Resistances
      if ((m = line.match(/([+-]?\d+)%\s*to Fire and Cold Resistances?/i))
        || (m = line.match(/火焰(?:与|與|和)(?:冰霜|冰冷)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰(?:与|與|和)(?:冰霜|冰冷)抗性/))) {
        const v = parseInt(m[1], 10); fire += v; cold += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*to Fire and Lightning Resistances?/i))
        || (m = line.match(/火焰(?:与|與|和)(?:闪电|閃電)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰(?:与|與|和)(?:闪电|閃電)抗性/))) {
        const v = parseInt(m[1], 10); fire += v; lightning += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*to Cold and Lightning Resistances?/i))
        || (m = line.match(/(?:冰霜|冰冷)(?:与|與|和)(?:闪电|閃電)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:冰霜|冰冷)(?:与|與|和)(?:闪电|閃電)抗性/))) {
        const v = parseInt(m[1], 10); cold += v; lightning += v; continue;
      }
      // Dual Elemental + Chaos Resistances (Desecrated / Hybrid mods)
      if ((m = line.match(/([+-]?\d+)%\s*to Fire and Chaos Resistances?/i))
        || (m = line.match(/火焰(?:与|與|和)混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰(?:与|與|和)混沌抗性/))) {
        const v = parseInt(m[1], 10); fire += v; chaos += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*to Cold and Chaos Resistances?/i))
        || (m = line.match(/(?:冰霜|冰冷)(?:与|與|和)混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:冰霜|冰冷)(?:与|與|和)混沌抗性/))) {
        const v = parseInt(m[1], 10); cold += v; chaos += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)%\s*to Lightning and Chaos Resistances?/i))
        || (m = line.match(/(?:闪电|閃電)(?:与|與|和)混沌抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:闪电|閃電)(?:与|與|和)混沌抗性/))) {
        const v = parseInt(m[1], 10); lightning += v; chaos += v; continue;
      }
      // Single Resistances
      if ((m = line.match(/([+-]?\d+)%\s*to Fire Resistances?/i))
        || (m = line.match(/火焰抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*火焰抗性/))) fire += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)%\s*to Cold Resistances?/i))
        || (m = line.match(/(?:冰霜|冰冷)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:冰霜|冰冷)抗性/))) cold += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)%\s*to Lightning Resistances?/i))
        || (m = line.match(/(?:闪电|閃電)抗性\s*([+-]?\d+)%/))
        || (m = line.match(/([+-]?\d+)%\s*(?:闪电|閃電)抗性/))) lightning += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)%\s*to Chaos Resistances?/i))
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
    }

    reset() {
      this.metricsById.clear();
      this.originalOrder = [];
      this.activeSort = 'default';
    }

    evaluateEntry(entry) {
      if (!entry || !entry.id || !entry.item) return null;
      const item = entry.item;
      const props = Array.isArray(item.properties) ? item.properties : [];
      const ext = item.extended || {};

      const nonRuneMods = [
        ...(item.implicitMods || []),
        ...(item.explicitMods || []),
        ...(item.fracturedMods || []),
        ...(item.enchantMods || []),
        ...(item.desecratedMods || []),
        ...(item.craftedMods || [])
      ];
      const runeMods = Array.isArray(item.runeMods) ? item.runeMods : [];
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

      // 1. Resistances (noSocket vs withSocket)
      const resNoSock = parseResistancesFromMods(nonRuneMods);
      const resRune = parseResistancesFromMods(runeMods);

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
        if (this.activeSort === 'priceAsc') {
          return (vA ? vA.priceScore : Number.MAX_SAFE_INTEGER) - (vB ? vB.priceScore : Number.MAX_SAFE_INTEGER);
        }
        return (vB ? (vB[this.activeSort] || 0) : -1) - (vA ? (vA[this.activeSort] || 0) : -1);
      });

      const frag = document.createDocumentFragment();
      for (let i = 0; i < rows.length; i++) frag.appendChild(rows[i]);
      container.appendChild(frag);
      return rows.length;
    }
  }

  window.NexusCalcEngine = new CalcEngine();
})();
