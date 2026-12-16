/**
 * POE2 Nexus Trade - Smart Context-Aware Calculation & Sorting Engine (v1.1.2)
 * Features:
 *  - Dual-mode calculation controlled by 2 live checkboxes:
 *      1) excludeSockets (不考虑镶嵌物 / 剔除符文与灵魂核心)
 *      2) normalizeQ20   (未腐化装备统一折算至 20% 品质)
 *  - Auto-detects loaded search result item types and exposes ONLY relevant sort metrics
 *    (e.g., weapons never show Armour/ES/Evasion sort clutter!)
 *  - Single-reflow DocumentFragment O(N log N) DOM sorter
 */
(() => {
  'use strict';

  const CURRENCY_WEIGHT = {
    mirror: 50000, divine: 100, annul: 12, chance: 4,
    chaos: 3, exalted: 1, regal: 0.4, alchemy: 0.3, vaal: 0.5
  };

  function parsePropNumber(prop) {
    if (!prop || !Array.isArray(prop.values) || !prop.values[0]) return 0;
    const raw = String(prop.values[0][0] || '').replace(/,/g, '');
    const m = raw.match(/(-?\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : 0;
  }

  function parseDamageRange(str) {
    const m = String(str || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
    if (!m) return { min: 0, max: 0 };
    return { min: parseFloat(m[1]), max: parseFloat(m[2]) };
  }

  function parseResistancesFromMods(mods) {
    let fire = 0, cold = 0, lightning = 0, chaos = 0;
    if (!Array.isArray(mods)) return { fire, cold, lightning, chaos, ele: 0, total: 0 };
    for (let i = 0; i < mods.length; i++) {
      const line = String(mods[i] || '');
      let m;
      if ((m = line.match(/([+-]?\d+)% to all Elemental Resistances/i))) {
        const v = parseInt(m[1], 10); fire += v; cold += v; lightning += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)% to Fire and Cold Resistances/i))) {
        const v = parseInt(m[1], 10); fire += v; cold += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)% to Fire and Lightning Resistances/i))) {
        const v = parseInt(m[1], 10); fire += v; lightning += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)% to Cold and Lightning Resistances/i))) {
        const v = parseInt(m[1], 10); cold += v; lightning += v; continue;
      }
      if ((m = line.match(/([+-]?\d+)% to Fire Resistance/i))) fire += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)% to Cold Resistance/i))) cold += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)% to Lightning Resistance/i))) lightning += parseInt(m[1], 10);
      if ((m = line.match(/([+-]?\d+)% to Chaos Resistance/i))) chaos += parseInt(m[1], 10);
    }
    const ele = fire + cold + lightning;
    return { fire, cold, lightning, chaos, ele, total: ele + chaos };
  }

  function sumDefenseIncPct(mods) {
    let armour = 0, evasion = 0, es = 0, ward = 0;
    if (!Array.isArray(mods)) return { armour, evasion, es, ward };
    for (let i = 0; i < mods.length; i++) {
      const line = String(mods[i] || '');
      const m = line.match(/(\d+)% increased ([^.,]+)/i);
      if (!m) continue;
      const v = parseInt(m[1], 10);
      const target = m[2].toLowerCase();
      if (target.includes('armour')) armour += v;
      if (target.includes('evasion')) evasion += v;
      if (target.includes('energy shield')) es += v;
      if (target.includes('ward')) ward += v;
    }
    return { armour, evasion, es, ward };
  }

  function parseWeaponModContributions(mods) {
    let physIncPct = 0, apsIncPct = 0;
    const flatPhys = { min: 0, max: 0 }, flatFire = { min: 0, max: 0 };
    const flatCold = { min: 0, max: 0 }, flatLight = { min: 0, max: 0 }, flatChaos = { min: 0, max: 0 };
    if (!Array.isArray(mods)) return { physIncPct, apsIncPct, flatPhys, flatFire, flatCold, flatLight, flatChaos };
    for (let i = 0; i < mods.length; i++) {
      const line = String(mods[i] || '');
      let m;
      if ((m = line.match(/(\d+)% increased Physical Damage/i))) physIncPct += parseInt(m[1], 10);
      if ((m = line.match(/(\d+)% increased Attack Speed/i))) apsIncPct += parseInt(m[1], 10);
      if ((m = line.match(/Adds (\d+) to (\d+) Physical Damage/i))) { flatPhys.min += +m[1]; flatPhys.max += +m[2]; }
      if ((m = line.match(/Adds (\d+) to (\d+) Fire Damage/i))) { flatFire.min += +m[1]; flatFire.max += +m[2]; }
      if ((m = line.match(/Adds (\d+) to (\d+) Cold Damage/i))) { flatCold.min += +m[1]; flatCold.max += +m[2]; }
      if ((m = line.match(/Adds (\d+) to (\d+) Lightning Damage/i))) { flatLight.min += +m[1]; flatLight.max += +m[2]; }
      if ((m = line.match(/Adds (\d+) to (\d+) Chaos Damage/i))) { flatChaos.min += +m[1]; flatChaos.max += +m[2]; }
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
      let dispArmour = 0, dispEvasion = 0, dispEs = 0, dispWard = 0, dispAps = 0;
      let dispPhys = { min: 0, max: 0 }, dispFire = { min: 0, max: 0 };
      let dispCold = { min: 0, max: 0 }, dispLight = { min: 0, max: 0 }, dispChaos = { min: 0, max: 0 };

      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const name = String(p.name || '').toLowerCase();
        if (name === 'quality') quality = parsePropNumber(p);
        else if (name === 'armour' || name === 'armor') dispArmour = parsePropNumber(p);
        else if (name.includes('evasion')) dispEvasion = parsePropNumber(p);
        else if (name.includes('energy shield')) dispEs = parsePropNumber(p);
        else if (name.includes('ward')) dispWard = parsePropNumber(p);
        else if (name.includes('attacks per second')) dispAps = parsePropNumber(p);
        else if (name === 'physical damage' && p.values?.[0]) dispPhys = parseDamageRange(p.values[0][0]);
        else if (name === 'chaos damage' && p.values?.[0]) dispChaos = parseDamageRange(p.values[0][0]);
        else if (name === 'elemental damage' && Array.isArray(p.values)) {
          for (let v = 0; v < p.values.length; v++) {
            const [valStr, typeCode] = p.values[v];
            const rng = parseDamageRange(valStr);
            if (typeCode === 4) { dispFire.min += rng.min; dispFire.max += rng.max; }
            else if (typeCode === 5) { dispCold.min += rng.min; dispCold.max += rng.max; }
            else if (typeCode === 6) { dispLight.min += rng.min; dispLight.max += rng.max; }
            else { dispFire.min += rng.min; dispFire.max += rng.max; }
          }
        }
      }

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

      const buildWeapon = (stripRunes) => {
        if (dispAps <= 0 || !(dispPhys.max > 0 || dispFire.max > 0 || dispCold.max > 0 || dispLight.max > 0 || dispChaos.max > 0)) {
          return { pDps: 0, pDpsQ20: 0, eDps: 0, cDps: 0, totalDps: 0, totalDpsQ20: 0, pDph: 0, pDphQ20: 0, eDph: 0, totalDph: 0, totalDphQ20: 0 };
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
          totalDphQ20: +totalDphQ20.toFixed(1)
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
          { key: 'pDph', label: `物理 DPH (${tag}${qTag})` }
        );
      }

      if (hasEs) opts.push({ key: 'es', label: `能量护盾 (${tag}${qTag})` });
      if (hasEvasion) opts.push({ key: 'evasion', label: `闪避值 (${tag}${qTag})` });
      if (hasArmourVal) opts.push({ key: 'armour', label: `护甲值 (${tag}${qTag})` });
      if (defTypeCount >= 2) opts.push({ key: 'totalDef', label: `总防御值 (${tag}${qTag})` });

      if (hasRes) {
        opts.push(
          { key: 'totalEleRes', label: `总元素抗性 (${tag})` },
          { key: 'totalAllRes', label: `总全抗性 (${tag})` }
        );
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
