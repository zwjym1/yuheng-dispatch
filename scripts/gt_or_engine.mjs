// Pure-function optimization core for 域衡智策 V2 Final (strict 0-crossing river geometry).
// Loads data/wangjing_60_real.json & data/wangjing_18_stress.json (rawRetained: false).
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const loadSnap = (name) => JSON.parse(readFileSync(path.join(ROOT, 'data', name), 'utf8'));

export const SNAPSHOTS = {
  wangjing_60_real: loadSnap('wangjing_60_real.json'),
  wangjing_18_stress: loadSnap('wangjing_18_stress.json'),
};

export const SCENARIOS = Object.values(SNAPSHOTS).map((s) => ({
  id: s.id, label: s.label, storeCount: s.stores.length, dataSourceTag: s.dataSourceTag,
}));

export const ANONYMIZED_STORES = SNAPSHOTS.wangjing_18_stress.stores;
const BRIDGE_WALK_MIN = 24.5;

// Exact Beixiaohe axis in GCJ-02 (matches amap_judge_live_bridge.mjs)
const RIVER_PTS = [
  [116.4573, 40.0036], [116.4601, 40.0050], [116.4620, 40.0055],
  [116.4658, 40.0056], [116.4682, 40.0057], [116.4741, 40.0061],
  [116.4776, 40.0056], [116.4803, 40.0054], [116.4890, 40.0044],
];

export function riverLatAtLng(lng) {
  if (lng <= RIVER_PTS[0][0]) return RIVER_PTS[0][1];
  for (let i = 1; i < RIVER_PTS.length; i++) {
    const [x0, y0] = RIVER_PTS[i - 1], [x1, y1] = RIVER_PTS[i];
    if (lng <= x1) return y0 + ((lng - x0) / (x1 - x0)) * (y1 - y0);
  }
  return RIVER_PTS[RIVER_PTS.length - 1][1];
}

// Enforce strict bank-side GCJ-02 coordinates so same-bank edges NEVER cross Beixiaohe
export function storeToGcj(s) {
  if (typeof s.lng === 'number' && typeof s.lat === 'number' && Number.isFinite(s.lng) && Number.isFinite(s.lat)) {
    return [Number(s.lng.toFixed(6)), Number(s.lat.toFixed(6))];
  }
  const lng = Number((116.4585 + s.x * 0.0265).toFixed(6));
  const rLat = riverLatAtLng(lng);
  let lat;
  if (s.bank === 'N') {
    const offset = 0.0014 + Math.max(0.05, Math.min(0.45, (0.45 - s.y) * 0.9)) * 0.0085;
    lat = rLat + offset;
  } else {
    const offset = 0.0014 + Math.max(0.05, Math.min(0.48, (s.y - 0.50) * 0.95)) * 0.0110;
    lat = rLat - offset;
  }
  return [lng, Number(lat.toFixed(6))];
}

function enrichStore(s, idx) {
  const [lng, lat] = storeToGcj(s);
  let taskType = '老客巡检';
  if (s.tier === 'DEEP') taskType = 'KA深谈';
  else if (idx % 2 === 0) taskType = '新签陌拜';
  if (['KA深谈','新签陌拜','老客巡检'].includes(s.taskType)) taskType = s.taskType;
  let windowNote = '正餐避双饭点 11:30–13:30 / 17:30–19:30（演练排班假设）';
  if (/早餐|烘焙/.test(s.label)) windowNote = '早餐避 07:00–09:30（可调先验）';
  else if (/烧烤|火锅/.test(s.label)) windowNote = '夜宵白天仅触达/避晚高峰（可调先验）';
  const navUrl = `https://uri.amap.com/navigation?to=${lng},${lat},${encodeURIComponent(s.label)}&mode=walk`;
  return {...s, lng, lat, taskType, windowNote, navUrl};
}

export const BASELINE_COMPARISON = {};

export function edgeWalkMin(a, b) {
  if (!a || !b || a.id === b.id) return 0;
  const euclidM = a.isRealPoi && b.isRealPoi ? Math.hypot((a.lng-b.lng)*85200,(a.lat-b.lat)*111000) : Math.hypot((a.x - b.x) * 2600, (a.y - b.y) * 2200);
  const baseMin = euclidM / 75;
  return Number((a.bank !== b.bank ? Math.max(baseMin * 1.45, BRIDGE_WALK_MIN * 0.72) : baseMin).toFixed(2));
}

function fmtTime(offsetMin) {
  const total = Math.round(9 * 60 + offsetMin);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function cvPct(vals) {
  if (!vals.length) return 0;
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
  if (mean <= 0) return 0;
  return Number(((Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length) / mean) * 100).toFixed(2));
}

function orderRouteNearest(stops) {
  if (stops.length <= 2) return stops.slice();
  const rem = stops.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const out = [rem.shift()];
  while (rem.length) {
    const cur = out[out.length - 1];
    let bestIdx = 0, bestD = Infinity;
    for (let i = 0; i < rem.length; i++) {
      const d = edgeWalkMin(cur, rem[i]);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    out.push(rem.splice(bestIdx, 1)[0]);
  }
  return out;
}

function buildTimeline(route, peakWindows, avoidPeak, delayAtMin = 0, delayAddMin = 0) {
  const timeline = [];
  let cursor = 0, peakHits = 0, delayed = false;
  const lunch = peakWindows[0] || {startMin: 150, endMin: 270};
  const dinner = peakWindows[1] || {startMin: 510, endMin: 630};
  const hitsWindow = (s, e, w) => s < w.endMin && e > w.startMin;

  for (let i = 0; i < route.length; i++) {
    const st = route[i];
    if (i > 0) {
      const w = edgeWalkMin(route[i - 1], st);
      timeline.push({kind: 'WALK', startMin: Number(cursor.toFixed(1)), endMin: Number((cursor + w).toFixed(1)),
        startTime: fmtTime(cursor), endTime: fmtTime(cursor + w), storeId: st.id, label: `步行 ${w}m`, conflict: false});
      cursor += w;
    }
    let dur = st.serviceMin;
    if (avoidPeak && hitsWindow(cursor, cursor + dur, lunch)) {
      timeline.push({kind: 'PEAK_PAUSE', startMin: Number(cursor.toFixed(1)), endMin: lunch.endMin,
        startTime: fmtTime(cursor), endTime: fmtTime(lunch.endMin), storeId: null, label: '午饭点避峰', conflict: false});
      cursor = lunch.endMin;
    } else if (avoidPeak && hitsWindow(cursor, cursor + dur, dinner)) {
      timeline.push({kind: 'PEAK_PAUSE', startMin: Number(cursor.toFixed(1)), endMin: dinner.endMin,
        startTime: fmtTime(cursor), endTime: fmtTime(dinner.endMin), storeId: null, label: '晚饭点避峰', conflict: false});
      cursor = dinner.endMin;
    }
    if (!delayed && delayAddMin > 0 && cursor >= delayAtMin) { dur += delayAddMin; delayed = true; }
    const conflict = (hitsWindow(cursor, cursor + dur, dinner) && (!avoidPeak || delayed))
      || (!avoidPeak && hitsWindow(cursor, cursor + dur, lunch));
    if (conflict) peakHits++;
    timeline.push({kind: st.tier, taskType: st.taskType, startMin: Number(cursor.toFixed(1)), endMin: Number((cursor + dur).toFixed(1)),
      startTime: fmtTime(cursor), endTime: fmtTime(cursor + dur), storeId: st.id, label: st.label, conflict});
    cursor += dur;
  }
  // Explicit 30m flexible buffer block at end of planned golden visiting window
  timeline.push({kind: 'BUFFER_30M', startMin: Number(cursor.toFixed(1)), endMin: Number((cursor + 30).toFixed(1)),
    startTime: fmtTime(cursor), endTime: fmtTime(cursor + 30), storeId: null, label: '30m 机动缓冲', conflict: false});
  return {timeline, peakHits, finishMin: Number(cursor.toFixed(1))};
}

function evalPartition(stores, peakWindows, assign, k, weights, maxWorkMin, forbidBarrier, avoidPeak, delayBd = -1, delayAdd = 0) {
  const buckets = Array.from({length: k}, () => []);
  stores.forEach((s, i) => buckets[assign[i]].push(s));

  let totalWalkMin = 0, totalCrossings = 0, totalPeakViol = 0, rejectedBd = 0;
  const bds = buckets.map((raw, bdIdx) => {
    const route = orderRouteNearest(raw);
    let deepTalkMin = 0, quickTouchMin = 0, walkMin = 0, crossings = 0, potential = 0;
    let kaCount = 0, newCount = 0, retCount = 0;
    const segments = [];
    for (let i = 0; i < route.length; i++) {
      const s = route[i];
      if (s.tier === 'DEEP') { deepTalkMin += s.serviceMin; kaCount++; }
      else { quickTouchMin += s.serviceMin; if (s.taskType === '新签陌拜') newCount++; else retCount++; }
      potential += s.potential;
      if (i > 0) {
        const w = edgeWalkMin(route[i - 1], s);
        const cross = route[i - 1].bank !== s.bank;
        walkMin += w;
        if (cross) crossings++;
        segments.push({from: route[i - 1].id, to: s.id, walkMin: w, crossesBeixiaohe: cross,
          fromXY: [route[i - 1].x, route[i - 1].y], toXY: [s.x, s.y],
          fromGcj: [route[i - 1].lng, route[i - 1].lat], toGcj: [s.lng, s.lat]});
      }
    }
    walkMin = Number(walkMin.toFixed(2));
    const serviceMin = deepTalkMin + quickTouchMin;
    const totalWorkMin = Number((serviceMin + walkMin).toFixed(2));
    const {timeline, peakHits, finishMin} = buildTimeline(route, peakWindows, avoidPeak, bdIdx === delayBd ? 315 : 0, bdIdx === delayBd ? delayAdd : 0);
    const overtimeMin = Number(Math.max(0, totalWorkMin - maxWorkMin).toFixed(2));
    const reasons = [];
    if (forbidBarrier && crossings > 0) reasons.push(`违背禁跨河约束（跨北小河 ${crossings} 次）`);
    if (overtimeMin > 0) reasons.push(`超时 +${overtimeMin} min（上限 ${maxWorkMin} min）`);
    if (peakHits > 0) reasons.push(`穿入设定的饭点禁入窗 ${peakHits} 次`);
    const status = reasons.length > 0 ? 'RED' : (totalWorkMin > maxWorkMin * 0.88 ? 'YELLOW' : 'GREEN');
    if (overtimeMin > 0) rejectedBd += 1;
    totalWalkMin += walkMin; totalCrossings += crossings; totalPeakViol += peakHits;
    const bank = route[0]?.bank || 'S';
    const backupPool = stores.filter((s) => s.bank === bank && !route.some((r) => r.id === s.id)).slice(0, 4)
      .map((s) => ({id: s.id, label: s.label, taskType: s.taskType, navUrl: s.navUrl}));
    return {
      bdId: `BD-${bdIdx + 1}`, bank, stops: route.map((s) => s.id), stopDetails: route,
      stopCount: route.length, deepCount: kaCount, touchCount: newCount + retCount,
      kaCount, newCount, retCount, potential, serviceMin,
      deepTalkMin, quickTouchMin, walkMin, totalWorkMin, finishMin,
      overtimeMin, crossings, peakViolations: peakHits, status, reasons, segments, timeline, backupPool,
      formulaText: `${totalWorkMin}m = KA深谈 ${deepTalkMin}m + 新签/巡检 ${quickTouchMin}m + 步行 ${walkMin}m`,
    };
  });

  const works = bds.map((b) => b.totalWorkMin);
  const workCV = cvPct(works);
  const potentialCV = cvPct(bds.map((b) => b.potential));
  const maxWork = works.length ? Math.max(...works) : 0;
  const minWork = works.length ? Math.min(...works) : 0;
  const penalty = weights.work * workCV + weights.potential * potentialCV +
    weights.walk * (totalWalkMin / 10) + weights.barrier * totalCrossings * 18 +
    (forbidBarrier ? totalCrossings * 120 : 0) + bds.reduce((s, b) => s + b.overtimeMin * 3, 0);

  return {
    bds, penalty: Number(penalty.toFixed(3)),
    metrics: {
      covered: stores.length, totalStores: stores.length, k,
      workCvPct: workCV, potentialCvPct: potentialCV,
      totalWalkMin: Number(totalWalkMin.toFixed(2)),
      maxWorkMin: Number(maxWork.toFixed(2)), minWorkMin: Number(minWork.toFixed(2)),
      workGapMin: Number((maxWork - minWork).toFixed(2)),
      totalCrossings, peakViolations: totalPeakViol, rejectedBdCount: rejectedBd,
      emptyBdCount: bds.filter((b) => b.stopCount === 0).length,
      meetsTarget15Pct: workCV <= 15 && rejectedBd === 0 && totalPeakViol === 0 &&
        (!forbidBarrier || totalCrossings === 0) && bds.every((b) => b.stopCount > 0),
    },
  };
}

function runKMeansBaseline(stores, peakWindows, k, maxWorkMin) {
  const step = Math.max(1, Math.floor(stores.length / k));
  let cents = Array.from({length: k}, (_, i) => [stores[Math.min(stores.length - 1, i * step)].x, stores[Math.min(stores.length - 1, i * step)].y]);
  let assign = new Array(stores.length).fill(0);
  for (let iter = 0; iter < 8; iter++) {
    assign = stores.map((s) => {
      let best = 0, bd = Infinity;
      for (let c = 0; c < k; c++) { const d = (s.x - cents[c][0]) ** 2 + (s.y - cents[c][1]) ** 2; if (d < bd) { bd = d; best = c; } }
      return best;
    });
    for (let c = 0; c < k; c++) {
      const grp = stores.filter((_, idx) => assign[idx] === c);
      if (grp.length) cents[c] = [grp.reduce((a, x) => a + x.x, 0) / grp.length, grp.reduce((a, x) => a + x.y, 0) / grp.length];
    }
  }
  return evalPartition(stores, peakWindows, assign, k, {work: 0.4, potential: 0.25, walk: 0.2, barrier: 0.15}, maxWorkMin, false, false).metrics;
}

function normalizeWeights(raw = {}) {
  const w = {work: Math.max(0, Number(raw.work ?? 0.45)), potential: Math.max(0, Number(raw.potential ?? 0.2)),
    walk: Math.max(0, Number(raw.walk ?? 0.2)), barrier: Math.max(0, Number(raw.barrier ?? 0.15))};
  const sum = w.work + w.potential + w.walk + w.barrier || 1;
  return {work: w.work / sum, potential: w.potential / sum, walk: w.walk / sum, barrier: w.barrier / sum};
}

export function solveGeoTerritory(opts = {}) {
  const hasCustom = Array.isArray(opts.customStores) && opts.customStores.length >= (opts.smallBatch ? 1 : 6);
  const baseSnap = hasCustom ? SNAPSHOTS.wangjing_60_real : (SNAPSHOTS[opts.scenario] || SNAPSHOTS.wangjing_18_stress);
  const snap = hasCustom ? {
    ...baseSnap,
    id: opts.scenario || 'wangjing_live_poi',
    label: opts.customLabel || '高德真实门店 · 望京实测POI',
    dataSourceTag: opts.dataSourceTag || 'AMAP_LIVE_POI_V5_EPHEMERAL',
    stores: opts.customStores,
  } : baseSnap;
  const stores = snap.stores.map((s, i) => enrichStore(s, i));
  const k = opts.smallBatch && stores.length===1 ? 1 : [2, 3, 4, 5, 6].includes(Number(opts.k)) ? Number(opts.k) : 6;
  const defaultMaxWorkMin = stores.length >= 40 ? 360 : 220;
  const requestedMaxWorkMin = Number(opts.maxWorkMin ?? defaultMaxWorkMin);
  const maxWorkMin = Number.isFinite(requestedMaxWorkMin)
    ? Math.max(60, Math.min(480, requestedMaxWorkMin)) : defaultMaxWorkMin;
  const forbidBarrier = Boolean(opts.forbidBarrier ?? false);
  const avoidPeak = opts.avoidPeak !== false;
  const weights = normalizeWeights(opts.weights);

  const northCount = stores.filter((s) => s.bank === 'N').length;
  const northShare = northCount === 0 ? 0 : northCount === stores.length ? k :
    Math.max(1, Math.min(k - 1, Math.round(k * (northCount / stores.length))));
  let ni = 0, si = 0;
  const assign = stores.map((s) => s.bank === 'N' ? (ni++ % northShare) : (northShare + (si++ % Math.max(1, k - northShare))));

  // Always start adjustments from the same optimized allocation used to generate suggestions.
  {
    let best = evalPartition(stores, snap.peakWindows, assign, k, weights, maxWorkMin, forbidBarrier, avoidPeak);
    for (let pass = 0; pass < 5; pass++) {
      let improved = false;
      for (let i = 0; i < assign.length; i++) {
        const cur = assign[i];
        if (best.bds[cur].stopCount <= 1) continue;
        for (let to = 0; to < k; to++) {
          if (to === cur) continue;
          if (forbidBarrier && best.bds[to].bank !== stores[i].bank) continue;
          assign[i] = to;
          const cand = evalPartition(stores, snap.peakWindows, assign, k, weights, maxWorkMin, forbidBarrier, avoidPeak);
          if (cand.penalty + 1e-6 < best.penalty) { best = cand; improved = true; break; }
          assign[i] = cur;
        }
      }
      if (!improved) break;
    }
  }

  // Replay edits in order, without moving unrelated stores or optimizing away an operator's edit.
  // The legacy single edit is appended when both forms are supplied.
  const swaps = [];
  const requestedSwaps = [...(Array.isArray(opts.swaps) ? opts.swaps : []), ...(opts.manualSwap ? [opts.manualSwap] : [])];
  for (const edit of requestedSwaps) {
    if (!edit || !Number.isInteger(edit.toBd) || edit.toBd < 0 || edit.toBd >= k) continue;
    const idx = stores.findIndex((s) => s.id === edit.storeId);
    if (idx < 0) continue;
    assign[idx] = edit.toBd;
    swaps.push({storeId: edit.storeId, toBd: edit.toBd});
  }

  const sol = evalPartition(stores, snap.peakWindows, assign, k, weights, maxWorkMin, forbidBarrier, avoidPeak);
  const kMeansBaseline = runKMeansBaseline(stores, snap.peakWindows, k, maxWorkMin);

  const flips = [];
  for (let i = 0; i < assign.length; i++) {
    const fromBd = assign[i];
    if (sol.bds[fromBd].stopCount <= 1) continue;
    for (let toBd = 0; toBd < k; toBd++) {
      if (toBd === fromBd) continue;
      if (forbidBarrier && sol.bds[toBd].bank !== stores[i].bank) continue;
      const alt = assign.slice(); alt[i] = toBd;
      const res = evalPartition(stores, snap.peakWindows, alt, k, weights, maxWorkMin, forbidBarrier, avoidPeak);
      const deltaCv = Number((res.metrics.workCvPct - sol.metrics.workCvPct).toFixed(2));
      const deltaGap = Number((res.metrics.workGapMin - sol.metrics.workGapMin).toFixed(2));
      if (deltaCv < -0.05 || deltaGap < -1.0) {
        flips.push({storeId: stores[i].id, storeLabel: stores[i].label, fromBd, toBd,
          fromLabel: `BD-${fromBd + 1}`, toLabel: `BD-${toBd + 1}`,
          newWorkCvPct: res.metrics.workCvPct, deltaWorkCvPct: deltaCv,
          newWorkGapMin: res.metrics.workGapMin, deltaWorkGapMin: deltaGap,
          newMaxWorkMin: res.metrics.maxWorkMin, deltaMaxWorkMin: Number((res.metrics.maxWorkMin - sol.metrics.maxWorkMin).toFixed(2))});
      }
    }
  }
  flips.sort((a, b) => a.deltaWorkCvPct - b.deltaWorkCvPct || a.deltaWorkGapMin - b.deltaWorkGapMin);

  const snapshotHash = createHash('sha256')
    .update(JSON.stringify({scenario: snap.id, k, maxWorkMin, forbidBarrier, avoidPeak, weights, assign}))
    .digest('hex').slice(0, 12);

  return {
    schema: 'geoterritory.v2.solution', scenario: snap.id, scenarioLabel: snap.label,
    dataSourceTag: snap.dataSourceTag, snapshotHash, rawRetained: false,
    qianyuCurve: snap.qianyuCurve, peakWindows: snap.peakWindows, barrierAxisY: snap.barrierAxisY,
    inputs: {scenario: snap.id, k, maxWorkMin, forbidBarrier, avoidPeak, weights, swaps},
    metrics: sol.metrics, kMeansBaseline,
    discreteLowerBoundNote: stores.length <= 20 && k >= 6
      ? '18 家店分给 6 名 BD（均值 3 店/人），含不可拆分 KA 深谈大店，存在离散底噪；切换「望京实战 · 60店/6BD」可观察收敛效果。'
      : '10 家/人/天为 KA深谈 + 新签陌拜 + 老客巡检混合排班口径，区别于纯 25 家/天扫街陌拜。',
    bds: sol.bds, flipSuggestions: flips.slice(0, 3), baselineComparison: BASELINE_COMPARISON,
  };
}

// Intraday 14:15 anomaly simulation & zero-crossing dynamic reassignment
export function simulateIntradayReassign(opts = {}) {
  const base = solveGeoTerritory(opts);
  const srcIdx = Math.min(1, base.bds.length - 1);
  const srcBd = base.bds[srcIdx];
  const targetStore = srcBd.stopDetails[srcBd.stopDetails.length - 1];
  const candidates = base.bds
    .map((b, i) => ({b, i}))
    .filter(({b, i}) => i !== srcIdx && b.bank === srcBd.bank)
    .sort((a, b) => a.b.totalWorkMin - b.b.totalWorkMin);
  const recv = candidates[0];
  if (!targetStore || !recv) {
    return {before: base, after: base, anomaly: null, reason: !targetStore ? '该成员没有可调整的门店' : '同岸没有可接手的成员'};
  }
  const reassigned = solveGeoTerritory({...opts, swaps: base.inputs.swaps, manualSwap: {storeId: targetStore.id, toBd: recv.i}});
  return {
    anomaly: {
      triggerTime: '14:15',
      srcBd: srcBd.bdId,
      srcBdIdx: srcIdx,
      recvBd: recv.b.bdId,
      recvBdIdx: recv.i,
      storeId: targetStore.id,
      storeLabel: targetStore.label,
      overtimeMin: 25,
      message: `⚠️ 情景假设：${srcBd.bdId} 在大店 KA 深谈超时 25 分钟，试算调整末店【${targetStore.label}】`,
      actionSummary: `将【${targetStore.label}】交给同岸 ${recv.b.bdId} 试排全天计划（未锁定历史，未计入延误）`,
    },
    before: base,
    after: reassigned,
  };
}

