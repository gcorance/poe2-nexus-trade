/**
 * POE2 Nexus Trade - No-Socket Calculation & O(N log N) DOM Sorting Engine
 * Computes true item power EXCLUDING socketed runes / soul cores (不考虑镶嵌物):
 *  - Resistances: Fire, Cold, Lightning, Chaos, Total Elemental Res, Total All Res
 *  - Defenses: Armour, Evasion, Energy Shield, Ward, Total Defense (current Q & @20% Q)
 *  - Offense: Physical DPS, Elemental DPS, Chaos DPS, Total DPS, Physical DPH, Elemental DPH, Total DPH (current Q & @20% Q)
 * Uses exact POE2 multiplicative quality formula:
 *   Final = BaseWithFlat * (1 + (modInc% + runeInc%) / 100) * (1 + quality / 100)
 */
(() => {
  'use strict';

  const SORT_METRICS = [
    { key: 'default', label: '默认排序', group: 'default' },
    { key: 'totalDps', label: '总 DPS (去镶嵌)', group: 'weapon' },
    { key: 'totalDpsQ20', label: '总 DPS @20品 (去镶嵌)', group: 'weapon' },
    { key: 'pDps', label: '物理 DPS (去镶嵌)', group: 'weapon' },
    { key: 'eDps', label: '元素 DPS (去镶嵌)', group: 'weapon' },
    { key: 'totalDph', label: '总 DPH 单发 (去镶嵌)', group: 'weapon' },
    { key: 'pDph', label: '物理 DPH (去镶嵌)', group: 'weapon' },
    { key: 'totalEleRes', label: '总元素抗性 (去镶嵌)', group: 'res' },
    { key: 'totalAllRes', label: '总全抗性 (去镶嵌)', group: 'res' },
    { key: 'es', label: '能量护盾 (去镶嵌)', group: 'def' },
    { key: 'evasion', label: '闪避值 (去镶嵌)', group: 'def' },
    { key: 'armour', label: '护甲值 (去镶嵌)', group: 'def' },
    { key: 'totalDef', label: '总防御值 (去镶嵌)', group: 'def' },
    { key: 'totalDefQ20', label: '总防御 @20品 (去镶嵌)', group: 'def' },
    { key: 'priceAsc', label: '价格从低到高', group: 'price' }
  ];

  // Currency approximate relative weights for fallback client-side price sorting
  const CURRENCY_WEIGHT = {
    mirror: 50000,
    divine: 100,
    annul: 12,
    chance: 4,
    chaos: 3,
    exalted: 1,
    regal: 0.4,
    alchemy: 0.3,
    vaal: 0.5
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
        const v = parseInt(m[1], 10);
        fire += v; cold += v; lightning += v;
        continue;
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
      if ((m = line.match(/([+-]?\d+)% to Fire Resistance/i))) {
        fire += parseInt(m[1], 10);
      }
      if ((m = line.match(/([+-]?\d+)% to Cold Resistance/i))) {
        cold += parseInt(m[1], 10);
      }
      if ((m = line.match(/([+-]?\d+)% to Lightning Resistance/i))) {
        lightning += parseInt(m[1], 10);
      }
      if ((m = line.match(/([+-]?\d+)% to Chaos Resistance/i))) {
        chaos += parseInt(m[1], 10);
      }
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
    let physIncPct = 0;
    let apsIncPct = 0;
    let flatPhys = { min: 0, max: 0 };
    let flatFire = { min: 0, max: 0 };
    let flatCold = { min: 0, max: 0 };
    let flatLight = { min: 0, max: 0 };
    let flatChaos = { min: 0, max: 0 };

    if (!Array.isArray(mods)) {
      return { physIncPct, apsIncPct, flatPhys, flatFire, flatCold, flatLight, flatChaos };
    }
    for (let i = 0; i < mods.length; i++) {
      const line = String(mods[i] || '');
      let m;
      if ((m = line.match(/(\d+)% increased Physical Damage/i))) {
        physIncPct += parseInt(m[1], 10);
      }
      if ((m = line.match(/(\d+)% increased Attack Speed/i))) {
        apsIncPct += parseInt(m[1], 10);
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Physical Damage/i))) {
        flatPhys.min += parseInt(m[1], 10); flatPhys.max += parseInt(m[2], 10);
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Fire Damage/i))) {
        flatFire.min += parseInt(m[1], 10); flatFire.max += parseInt(m[2], 10);
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Cold Damage/i))) {
        flatCold.min += parseInt(m[1], 10); flatCold.max += parseInt(m[2], 10);
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Lightning Damage/i))) {
        flatLight.min += parseInt(m[1], 10); flatLight.max += parseInt(m[2], 10);
      }
      if ((m = line.match(/Adds (\d+) to (\d+) Chaos Damage/i))) {
        flatChaos.min += parseInt(m[1], 10); flatChaos.max += parseInt(m[2], 10);
      }
    }
    return { physIncPct, apsIncPct, flatPhys, flatFire, flatCold, flatLight, flatChaos };
  }

  class CalcEngine {
    constructor() {
      this.metricsById = new Map(); // itemId -> computed metrics
      this.originalOrder = [];      // preserves original trade sort order
      this.activeSort = 'default';
    }

    reset() {
      this.metricsById.clear();
      this.originalOrder = [];
      this.activeSort = 'default';
    }

    /**
     * Compute exact No-Socket metrics from raw /api/trade2/fetch/ entry
     */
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
      const totalSockets = Array.isArray(item.sockets) ? item.sockets.length : 0;
      const hasRunes = runeMods.length > 0 || socketedCount > 0;
      const corrupted = Boolean(item.corrupted);

      // Extract quality & base properties
      let quality = 0;
      let dispArmour = 0, dispEvasion = 0, dispEs = 0, dispWard = 0;
      let dispAps = 0;
      let dispPhys = { min: 0, max: 0 };
      let dispFire = { min: 0, max: 0 };
      let dispCold = { min: 0, max: 0 };
      let dispLight = { min: 0, max: 0 };
      let dispChaos = { min: 0, max: 0 };

      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        const name = String(p.name || '').toLowerCase();
        if (name === 'quality') {
          quality = parsePropNumber(p);
        } else if (name === 'armour' || name === 'armor') {
          dispArmour = parsePropNumber(p);
        } else if (name.includes('evasion')) {
          dispEvasion = parsePropNumber(p);
        } else if (name.includes('energy shield')) {
          dispEs = parsePropNumber(p);
        } else if (name.includes('ward')) {
          dispWard = parsePropNumber(p);
        } else if (name.includes('attacks per second')) {
          dispAps = parsePropNumber(p);
        } else if (name === 'physical damage' && p.values?.[0]) {
          dispPhys = parseDamageRange(p.values[0][0]);
        } else if (name === 'chaos damage' && p.values?.[0]) {
          dispChaos = parseDamageRange(p.values[0][0]);
        } else if (name === 'elemental damage' && Array.isArray(p.values)) {
          // POE2 value type codes: 4 = Fire, 5 = Cold, 6 = Lightning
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

      // 1. Resistances (Strictly excluding runeMods)
      const resNoSocket = parseResistancesFromMods(nonRuneMods);
      const resFromRunes = parseResistancesFromMods(runeMods);

      // 2. Defenses (Back-calculate removing rune % inc, then project @Cur & @Q20)
      const defModPct = sumDefenseIncPct(nonRuneMods);
      const defRunePct = sumDefenseIncPct(runeMods);

      const calcNoSocketDef = (disp, modPct, runePct) => {
        if (disp <= 0) return { cur: 0, q20: 0 };
        const totalMult = (1 + (modPct + runePct) / 100) * qFactorCur;
        const rawBase = disp / (totalMult || 1);
        const cur = Math.round(rawBase * (1 + modPct / 100) * qFactorCur);
        const q20 = Math.round(rawBase * (1 + modPct / 100) * qFactor20);
        return { cur, q20 };
      };

      const armour = calcNoSocketDef(dispArmour, defModPct.armour, defRunePct.armour);
      const evasion = calcNoSocketDef(dispEvasion, defModPct.evasion, defRunePct.evasion);
      const es = calcNoSocketDef(dispEs, defModPct.es, defRunePct.es);
      const ward = calcNoSocketDef(dispWard, defModPct.ward, defRunePct.ward);
      const totalDef = armour.cur + evasion.cur + es.cur + ward.cur;
      const totalDefQ20 = armour.q20 + evasion.q20 + es.q20 + ward.q20;

      // 3. Weapon DPS & DPH (Removing rune flat damage, rune %phys, rune %aps)
      const wMod = parseWeaponModContributions(nonRuneMods);
      const wRune = parseWeaponModContributions(runeMods);

      let pDps = 0, pDpsQ20 = 0, eDps = 0, cDps = 0, totalDps = 0, totalDpsQ20 = 0;
      let pDph = 0, eDph = 0, cDph = 0, totalDph = 0, totalDphQ20 = 0;
      let cleanAps = dispAps;

      if (dispAps > 0 && (dispPhys.max > 0 || dispFire.max > 0 || dispCold.max > 0 || dispLight.max > 0 || dispChaos.max > 0)) {
        // Remove rune APS contribution if any
        if (wRune.apsIncPct > 0) {
          const baseAps = dispAps / (1 + (wMod.apsIncPct + wRune.apsIncPct) / 100);
          cleanAps = baseAps * (1 + wMod.apsIncPct / 100);
        }

        // Physical damage without runes
        const dispPhysAvg = (dispPhys.min + dispPhys.max) / 2;
        if (dispPhysAvg > 0) {
          const totalPhysMult = (1 + (wMod.physIncPct + wRune.physIncPct) / 100) * qFactorCur;
          const rawPhysAvg = Math.max(0, dispPhysAvg / (totalPhysMult || 1) - (wRune.flatPhys.min + wRune.flatPhys.max) / 2);
          pDph = rawPhysAvg * (1 + wMod.physIncPct / 100) * qFactorCur;
          const pDph20 = rawPhysAvg * (1 + wMod.physIncPct / 100) * qFactor20;
          pDps = pDph * cleanAps;
          pDpsQ20 = pDph20 * cleanAps;
        }

        // Elemental damage without runes (subtract flat elemental runes)
        const fireAvg = Math.max(0, (dispFire.min + dispFire.max) / 2 - (wRune.flatFire.min + wRune.flatFire.max) / 2);
        const coldAvg = Math.max(0, (dispCold.min + dispCold.max) / 2 - (wRune.flatCold.min + wRune.flatCold.max) / 2);
        const lightAvg = Math.max(0, (dispLight.min + dispLight.max) / 2 - (wRune.flatLight.min + wRune.flatLight.max) / 2);
        const chaosAvg = Math.max(0, (dispChaos.min + dispChaos.max) / 2 - (wRune.flatChaos.min + wRune.flatChaos.max) / 2);

        eDph = fireAvg + coldAvg + lightAvg;
        cDph = chaosAvg;
        eDps = eDph * cleanAps;
        cDps = cDph * cleanAps;

        totalDph = pDph + eDph + cDph;
        totalDps = pDps + eDps + cDps;
        totalDpsQ20 = pDpsQ20 + eDps + cDps;
        totalDphQ20 = cleanAps > 0 ? totalDpsQ20 / cleanAps : 0;
      }

      // Price normalization for client-side sort
      const priceObj = entry.listing?.price;
      const priceScore = priceObj && typeof priceObj.amount === 'number'
        ? priceObj.amount * (CURRENCY_WEIGHT[priceObj.currency] || 1)
        : Number.MAX_SAFE_INTEGER;

      const metrics = {
        id: entry.id,
        quality,
        targetQ20,
        corrupted,
        hasRunes,
        socketedCount,
        totalSockets,
        // Resistances
        fireRes: resNoSocket.fire,
        coldRes: resNoSocket.cold,
        lightningRes: resNoSocket.lightning,
        chaosRes: resNoSocket.chaos,
        totalEleRes: resNoSocket.ele,
        totalAllRes: resNoSocket.total,
        runeResDelta: resFromRunes.total,
        // Defenses
        armour: armour.cur,
        armourQ20: armour.q20,
        evasion: evasion.cur,
        evasionQ20: evasion.q20,
        es: es.cur,
        esQ20: es.q20,
        ward: ward.cur,
        totalDef,
        totalDefQ20,
        // Offense
        aps: Number(cleanAps.toFixed(2)),
        pDps: Number(pDps.toFixed(1)),
        pDpsQ20: Number(pDpsQ20.toFixed(1)),
        eDps: Number(eDps.toFixed(1)),
        cDps: Number(cDps.toFixed(1)),
        totalDps: Number(totalDps.toFixed(1)),
        totalDpsQ20: Number(totalDpsQ20.toFixed(1)),
        pDph: Number(pDph.toFixed(1)),
        eDph: Number(eDph.toFixed(1)),
        totalDph: Number(totalDph.toFixed(1)),
        totalDphQ20: Number(totalDphQ20.toFixed(1)),
        // Price
        priceScore,
        priceText: priceObj ? `${priceObj.amount} ${priceObj.currency}` : '-',
        isWeapon: totalDps > 0,
        isArmour: totalDef > 0
      };

      if (!this.metricsById.has(entry.id)) {
        this.originalOrder.push(entry.id);
      }
      this.metricsById.set(entry.id, metrics);
      return metrics;
    }

    getMetrics(itemId) {
      return this.metricsById.get(itemId) || null;
    }

    getSortOptions() {
      return SORT_METRICS;
    }

    /**
     * Single-reflow DocumentFragment DOM sort of .resultset .row[data-id]
     */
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
        const mA = this.metricsById.get(idA);
        const mB = this.metricsById.get(idB);
        if (this.activeSort === 'priceAsc') {
          const vA = mA ? mA.priceScore : Number.MAX_SAFE_INTEGER;
          const vB = mB ? mB.priceScore : Number.MAX_SAFE_INTEGER;
          return vA - vB;
        }
        const vA = mA ? (mA[this.activeSort] || 0) : -1;
        const vB = mB ? (mB[this.activeSort] || 0) : -1;
        return vB - vA; // Descending for DPS / DPH / Res / Def
      });

      const frag = document.createDocumentFragment();
      for (let i = 0; i < rows.length; i++) {
        frag.appendChild(rows[i]);
      }
      container.appendChild(frag);
      return rows.length;
    }
  }

  window.NexusCalcEngine = new CalcEngine();
})();
