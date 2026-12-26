import {createHash} from 'node:crypto';
import {crossesAxis} from './amap_judge_live_bridge.mjs';
import {edgeWalkMin} from './gt_or_engine.mjs';

const round = (n) => Number(n.toFixed(2));
const clock = (n) => `${String(9 + Math.floor(Math.round(n) / 60)).padStart(2, '0')}:${String(Math.round(n) % 60).padStart(2, '0')}`;
const cv = (xs) => {
  const mean = xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
  return mean ? round(Math.sqrt(xs.reduce((n, x) => n + (x - mean) ** 2, 0) / xs.length) / mean * 100) : 0;
};
const overlaps = (s, e, w) => s < w.endMin && e > w.startMin;
const task = (t) => Boolean(t.taskType);
const clone = (v) => structuredClone(v);
const timelineItem = (kind, startMin, endMin, props = {}) => ({kind, startMin: round(startMin), endMin: round(endMin), startTime: clock(startMin), endTime: clock(endMin), conflict: false, storeId: null, ...props});
function validRecord(r) {
  return r && Number.isFinite(r.durationMin) && r.durationMin >= 0 && Number.isFinite(r.distanceM) && r.distanceM >= 0 &&
    Array.isArray(r.coords) && r.coords.length >= 2 && r.coords.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
}
function edge(a, b, polylines) {
  const r = polylines[`${a.id}->${b.id}`];
  let walkMin;
  if (validRecord(r)) walkMin = r.durationMin;
  else if ((a.isRealPoi || b.isRealPoi) && [a.lng, a.lat, b.lng, b.lat].every(Number.isFinite)) {
    const lat = (a.lat + b.lat) / 2 * Math.PI / 180;
    walkMin = Math.hypot((a.lng - b.lng) * 111320 * Math.cos(lat), (a.lat - b.lat) * 111320) / 75 * 1.25;
  } else walkMin = edgeWalkMin(a, b);
  const excursion = validRecord(r) && r.coords.some((p,i)=>i>0 && crossesAxis(r.coords[i-1],p));
  return {from: a.id, to: b.id, walkMin: round(walkMin), verified: Boolean(validRecord(r)), source: validRecord(r) ? 'AMAP_REST_V5' : 'DISTANCE_ESTIMATE', distanceM: validRecord(r) ? r.distanceM : null,
    crossesBeixiaohe: a.bank !== b.bank || excursion, fromXY: [a.x, a.y], toXY: [b.x, b.y], fromGcj: [a.lng, a.lat], toGcj: [b.lng, b.lat]};
}
function appendVisit(timeline, segments, route, store, cursor, sol, polylines) {
  if (route.length) {
    const seg = edge(route.at(-1), store, polylines);
    segments.push(seg);
    timeline.push(timelineItem('WALK', cursor, cursor + seg.walkMin, {storeId: store.id, label: `步行 ${seg.walkMin} 分钟`, verified: seg.verified}));
    cursor += seg.walkMin;
  }
  const duration = Number(store.serviceMin);
  const windows = sol.peakWindows || [];
  if (sol.inputs?.avoidPeak !== false) {
    for (let i = 0; i <= windows.length; i++) {
      const conflict = windows.find((w) => overlaps(cursor, cursor + duration, w));
      if (!conflict) break;
      timeline.push(timelineItem('PEAK_PAUSE', cursor, conflict.endMin, {label: conflict.label || '商户高峰等待'}));
      cursor = conflict.endMin;
    }
  }
  timeline.push(timelineItem(store.tier || 'TOUCH', cursor, cursor + duration, {storeId: store.id, label: store.label,
    taskType: store.taskType || (store.tier === 'DEEP' ? 'KA深谈' : '老客巡检'), conflict: windows.some((w) => overlaps(cursor, cursor + duration, w))}));
  route.push(store);
  return cursor + duration;
}
function summarize(b, route, timeline, segments, sol) {
  const visits = timeline.filter(task);
  const deepTalkMin = route.filter((s) => s.tier === 'DEEP').reduce((n, s) => n + s.serviceMin, 0);
  const quickTouchMin = route.filter((s) => s.tier !== 'DEEP').reduce((n, s) => n + s.serviceMin, 0);
  const walkMin = round(timeline.filter((t) => t.kind === 'WALK').reduce((n, t) => n + t.endMin - t.startMin, 0));
  const serviceMin = round(deepTalkMin + quickTouchMin), totalWorkMin = round(serviceMin + walkMin);
  const finishMin = timeline.at(-1)?.endMin || 0;
  const overtimeMin = round(Math.max(0, totalWorkMin - (sol.inputs?.maxWorkMin ?? 360)));
  const crossings = segments.filter((s) => s.crossesBeixiaohe).length;
  const peakViolations = visits.filter((t) => t.conflict).length;
  const reasons = [];
  if (overtimeMin) reasons.push(`净工时超出上限 ${overtimeMin} 分钟`);
  if (finishMin > 540) reasons.push(`超过18:00 ${round(finishMin - 540)} 分钟`);
  if (peakViolations) reasons.push(`饭点冲突 ${peakViolations} 次`);
  if (sol.inputs?.forbidBarrier && crossings) reasons.push(`跨河 ${crossings} 次`);
  const kaCount = route.filter((s) => s.tier === 'DEEP').length;
  const newCount = route.filter((s) => s.tier !== 'DEEP' && s.taskType === '新签陌拜').length;
  const retCount = route.length - kaCount - newCount;
  return {...b, bank: route[0]?.bank || b.bank, stopDetails: route, stops: route.map((s) => s.id), stopCount: route.length,
    kaCount, newCount, retCount, deepCount: kaCount, touchCount: newCount + retCount,
    potential: route.reduce((n, s) => n + Number(s.potential || 0), 0), deepTalkMin, quickTouchMin, serviceMin, walkMin, totalWorkMin,
    finishMin, overtimeMin, crossings, peakViolations, segments, timeline: [...timeline, timelineItem('BUFFER_30M', finishMin, finishMin + 30, {label: '30分钟机动缓冲（不计入净工时）'})],
    status: reasons.length ? 'RED' : totalWorkMin > (sol.inputs?.maxWorkMin ?? 360) * .88 ? 'YELLOW' : 'GREEN', reasons, backupPool: [],
    formulaText: `${totalWorkMin}m = 服务 ${serviceMin}m + 步行 ${walkMin}m`};
}
function schedule(b, sol, polylines) {
  const timeline = [], segments = [], route = [];
  let cursor = 0;
  for (const s of b.stopDetails) cursor = appendVisit(timeline, segments, route, s, cursor, sol, polylines);
  return summarize(b, route, timeline, segments, sol);
}
function finish(sol, bds, deferred, changes, event, events = sol.events || []) {
  const m = sol.metrics || {}, works = bds.map((b) => b.totalWorkMin);
  const totalSegments = bds.reduce((n, b) => n + b.segments.length, 0);
  const metrics = {...m, covered: bds.reduce((n, b) => n + b.stopCount, 0), totalStores: bds.reduce((n, b) => n + b.stopCount, deferred.length), k: bds.length,
    workCvPct: cv(works), potentialCvPct: cv(bds.map((b) => b.potential)), totalWalkMin: round(bds.reduce((n, b) => n + b.walkMin, 0)),
    maxWorkMin: Math.max(0, ...works), minWorkMin: Math.min(...works), workGapMin: round(Math.max(0, ...works) - Math.min(...works)),
    totalCrossings: bds.reduce((n, b) => n + b.crossings, 0), peakViolations: bds.reduce((n, b) => n + b.peakViolations, 0),
    rejectedBdCount: bds.filter((b) => b.overtimeMin > 0).length, emptyBdCount: bds.filter((b) => !b.stopCount).length,
    lateCount: bds.filter((b) => b.finishMin > 540).length, deferredCount: deferred.length, totalSegments,
    verifiedSegments: bds.reduce((n, b) => n + b.segments.filter((s) => s.verified).length, 0)};
  metrics.meetsTarget15Pct = metrics.workCvPct <= 15 && !metrics.rejectedBdCount && !metrics.peakViolations && !metrics.emptyBdCount && !metrics.lateCount && !deferred.length && (!sol.inputs?.forbidBarrier || !metrics.totalCrossings);
  const snapshotHash = createHash('sha256').update(JSON.stringify({inputs: sol.inputs, bds: bds.map((b) => ({id: b.bdId, stops: b.stopDetails.map(d=>[d.id,d.lng,d.lat,d.potential]), timeline: b.timeline, offDuty: b.offDuty, leaveAtMin: b.leaveAtMin, segments:b.segments.map(t=>[t.verified,t.distanceM,t.crossesBeixiaohe])})), deferred, event, events})).digest('hex').slice(0, 12);
  return {...sol, bds, metrics, deferred, changes, event, events, snapshotHash, flipSuggestions: []};
}

/** Pure schedule recomputation. Route order stays fixed except for an explicit move or leave event. */
export function retime(solution, polylines = {}, event = null) {
  if (!solution || !Array.isArray(solution.bds) || !solution.bds.length) throw new Error('缺少有效的人员计划');
  const sol = clone(solution);
  const ids = sol.bds.flatMap((b) => (b.stopDetails || []).map((s) => s.id)).concat((sol.deferred || []).map((s) => s.id));
  if (new Set(ids).size !== ids.length) throw new Error('门店重复分配，请重新生成计划');
  if (sol.bds.some((b) => !Array.isArray(b.stopDetails) || b.stopDetails.some((s) => !s.id || !Number.isFinite(s.serviceMin) || s.serviceMin < 0))) throw new Error('门店服务时长无效');
  const events = clone(Array.isArray(sol.events) ? sol.events : sol.event ? [sol.event] : []);
  const operational = events.filter((e) => e.type === 'delay' || e.type === 'leave');
  // An operational snapshot already contains elapsed work, waits and interruptions.
  // Rescheduling it from 09:00 would erase the history of earlier events.
  let bds = operational.length ? sol.bds : sol.bds.map((b) => schedule(b, sol, polylines));
  const deferred = clone(sol.deferred || []), changes = [];
  if (!event) return finish(sol, bds, deferred, sol.changes || [], sol.event || null, events);
  if ((event.type === 'delay' || event.type === 'leave') && operational.length && event.minute < operational.at(-1).minute) throw new Error('请按时间顺序处理异常，或先撤销较晚的事件');
  if (event.type === 'move') {
    if (operational.length) throw new Error('已有执行事件，请通过延误或离岗调整，或先撤销事件再手动排班');
    const fromBd = bds.findIndex((b) => b.stops.includes(event.storeId));
    const toBd = event.toBd;
    if (fromBd < 0 || !Number.isInteger(toBd) || !bds[toBd]) throw new Error('请选择有效门店和接手人员');
    if (fromBd === toBd) throw new Error('门店已由该成员负责');
    if (bds[fromBd].stopCount <= 1) throw new Error('该成员仅有一家门店，无法继续移出');
    const store = bds[fromBd].stopDetails.find((s) => s.id === event.storeId);
    if (sol.inputs?.forbidBarrier && bds[toBd].bank !== store.bank) throw new Error('当前禁止跨河，请选择同岸成员');
    bds[fromBd].stopDetails = bds[fromBd].stopDetails.filter((s) => s.id !== store.id);
    bds[toBd].stopDetails.push(store);
    bds = bds.map((b) => schedule(b, sol, polylines));
    changes.push({storeId: store.id, fromBd, toBd});
  } else if (event.type === 'delay') {
    const {bdIdx, minute, extra, relief} = event;
    if (!Number.isInteger(bdIdx) || !bds[bdIdx] || !Number.isFinite(minute) || minute < 0 || minute > 540 ||
        !Number.isFinite(extra) || extra <= 0 || extra > 180 || (relief !== undefined && typeof relief !== 'boolean')) throw new Error('延误人员、时间或时长无效');
    if (bds[bdIdx].offDuty) throw new Error('该成员已离岗，不能继续延长拜访');
    const original = bds[bdIdx];
    const visit = original.timeline.find((t) => task(t) && t.endMin > minute);
    if (!visit) throw new Error('该成员已无可延长的拜访');
    const targetIdx = original.stopDetails.findIndex((s) => s.id === visit.storeId);
    const delayedStore = {...original.stopDetails[targetIdx], serviceMin: round(original.stopDetails[targetIdx].serviceMin + extra)};
    // Freeze every earlier interval, including travel or waiting already planned before this visit.
    const prefix = original.timeline.filter((t) => t.kind !== 'BUFFER_30M' && t.endMin <= visit.startMin);
    const rebuildSource = (tail) => {
      const route = original.stopDetails.slice(0, targetIdx).concat(delayedStore);
      const timeline = clone(prefix);
      const end = round(visit.endMin + extra);
      timeline.push({...visit, endMin: end, endTime: clock(end), delayed: true,
        conflict: (sol.peakWindows || []).some((w) => overlaps(visit.startMin, end, w))});
      const segments = clone(original.segments.slice(0, targetIdx));
      let cursor = end;
      for (const store of tail) cursor = appendVisit(timeline, segments, route, store, cursor, sol, polylines);
      return summarize(original, route, timeline, segments, sol);
    };
    const tail = original.stopDetails.slice(targetIdx + 1);
    bds[bdIdx] = rebuildSource(tail);
    if (relief && tail.length) {
      // Prefer the last visit to avoid disturbing intervening appointments. If it
      // cannot be moved, evaluate the remaining unstarted visits individually.
      let choice;
      for(let slot=tail.length-1;slot>=0;slot--){
      const store = tail[slot];
      const shorter = rebuildSource(tail.filter(d=>d.id!==store.id));
      if(shorter.crossings>bds[bdIdx].crossings&&sol.inputs.forbidBarrier)continue;
      const beforeMaxWork = Math.max(...bds.map((b) => b.totalWorkMin));
      const candidates = [];
      bds.forEach((b, toBd) => {
        if (toBd === bdIdx || b.offDuty || !b.stopCount || b.bank !== store.bank) return;
        const timeline = clone(b.timeline.filter((t) => t.kind !== 'BUFFER_30M'));
        const route = b.stopDetails.slice(), segments = clone(b.segments);
        const cursor = Math.max(b.finishMin, minute);
        if (cursor > b.finishMin) timeline.push(timelineItem('WAIT', b.finishMin, cursor, {label: '等待临时任务'}));
        appendVisit(timeline, segments, route, store, cursor, sol, polylines);
        const next = summarize(b, route, timeline, segments, sol);
        const maxWork = Math.max(...bds.map((x, i) => i === bdIdx ? shorter.totalWorkMin : i === toBd ? next.totalWorkMin : x.totalWorkMin));
        if (!next.overtimeMin && next.finishMin <= 540 && !next.peakViolations && (!sol.inputs?.forbidBarrier || !next.crossings) &&
            (shorter.finishMin < bds[bdIdx].finishMin || maxWork < beforeMaxWork)) candidates.push({toBd, next, maxWork});
      });
      candidates.sort((a, b) => a.maxWork - b.maxWork || a.next.finishMin - b.next.finishMin || a.toBd - b.toBd);
      if (candidates.length) {
        const best = candidates[0];
        const cost=shorter.reasons.length*100000+Math.max(0,shorter.finishMin-540)*100+shorter.overtimeMin*100+best.maxWork;
        if(!choice||cost<choice.cost)choice={store,shorter,best,cost};
        if(!shorter.reasons.length)break;
      }
      }
      if(choice){
        const {shorter,best,store}=choice;
        bds[bdIdx]=shorter; bds[best.toBd]=best.next;
        changes.push({storeId: store.id, fromBd: bdIdx, toBd: best.toBd});
      }
    }
  } else if (event.type === 'leave') {
    const {bdIdx, minute} = event;
    if (!Number.isInteger(bdIdx) || !bds[bdIdx] || !Number.isFinite(minute) || minute < 0 || minute > 540) throw new Error('离岗人员或演练时刻无效');
    if (bds[bdIdx].offDuty) throw new Error('该成员已离岗，无需重复处理');
    const source = bds[bdIdx];
    const started = new Set(source.timeline.filter((t) => task(t) && t.startMin <= minute).map((t) => t.storeId));
    const keep = source.stopDetails.filter((s) => started.has(s.id));
    const pending = source.stopDetails.filter((s) => !started.has(s.id));
    const lastEnd = source.timeline.filter((t) => task(t) && started.has(t.storeId)).at(-1)?.endMin || 0;
    const cutoff = Math.max(minute, lastEnd);
    const history = source.timeline.filter((t) => t.kind !== 'BUFFER_30M' && t.startMin < cutoff).map((t) => {
      if (t.endMin <= cutoff) return t;
      return {...t, endMin: cutoff, endTime: clock(cutoff), interrupted: true, storeId: null, label: t.kind === 'WALK' ? '离岗前已发生步行' : '离岗前等待'};
    });
    bds[bdIdx] = {...summarize(source, keep, history, source.segments.slice(0, Math.max(0, keep.length - 1)), sol), offDuty: true, leaveAtMin: cutoff};
    for (const store of pending) {
      const candidates = [];
      bds.forEach((b, toBd) => {
        if (toBd === bdIdx || b.offDuty || !b.stopCount || b.bank !== store.bank) return;
        const timeline = clone(b.timeline.filter((t) => t.kind !== 'BUFFER_30M'));
        const segments = clone(b.segments), route = b.stopDetails.slice();
        let cursor = Math.max(b.finishMin, minute);
        if (cursor > b.finishMin) timeline.push(timelineItem('WAIT', b.finishMin, cursor, {label: '等待临时任务'}));
        appendVisit(timeline, segments, route, store, cursor, sol, polylines);
        const next = summarize(b, route, timeline, segments, sol);
        if (!next.overtimeMin && next.finishMin <= 540 && !next.peakViolations && (!sol.inputs?.forbidBarrier || !next.crossings)) candidates.push({toBd, next});
      });
      candidates.sort((a, b) => a.next.finishMin - b.next.finishMin || a.next.totalWorkMin - b.next.totalWorkMin || a.toBd - b.toBd);
      const selected = candidates[0];
      if (selected) bds[selected.toBd] = selected.next;
      else deferred.push({...store, deferReason: '同岸成员无法在工时、饭点和18点前约束内接手'});
      changes.push({storeId: store.id, fromBd: bdIdx, toBd: selected?.toBd ?? -1});
    }
  } else throw new Error('暂不支持该调整类型');
  return finish(sol, bds, deferred, changes, clone(event), events.concat(clone(event)));
}


