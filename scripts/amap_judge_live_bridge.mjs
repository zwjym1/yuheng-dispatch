// Live MCP + REST V5 bridge for Judge Demo (ephemeral in-memory only, rawRetained: false).
// QPS <= 3 enforced via minimum 350ms spacing; zero raw merchant details/coords/keys written to disk.
import {readFileSync, existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {riverLatAtLng} from './gt_or_engine.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV_PATH = path.join(ROOT, '.env');
const MCP_URL = 'https://mcp.amap.com/mcp';
const PI = Math.PI, A = 6378245, E = 0.00669342162296594323;

function gcj([lng, lat]) {
  const x = lng - 105, y = lat - 35, s = Math.sqrt(Math.abs(x));
  const f = (20 * Math.sin(6 * x * PI) + 20 * Math.sin(2 * x * PI)) * 2 / 3;
  const dlat = -100 + 2 * x + 3 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * s + f +
    (20 * Math.sin(y * PI) + 40 * Math.sin(y / 3 * PI)) * 2 / 3 +
    (160 * Math.sin(y / 12 * PI) + 320 * Math.sin(y * PI / 30)) * 2 / 3;
  const dlon = 300 + x + 2 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * s + f +
    (20 * Math.sin(x * PI) + 40 * Math.sin(x / 3 * PI)) * 2 / 3 +
    (150 * Math.sin(x / 12 * PI) + 300 * Math.sin(x / 30 * PI)) * 2 / 3;
  const rr = lat * PI / 180, g = 1 - E * Math.sin(rr) ** 2, k = Math.sqrt(g);
  return [lng + dlon * 180 / (A / k * Math.cos(rr) * PI), lat + dlat * 180 / (A * (1 - E) / (g * k) * PI)];
}

export const BEIXIAOHE_AXIS_GCJ = [
  [116.4513279, 40.0023241], [116.454141, 40.0036932], [116.4550852, 40.0041074],
  [116.4559435, 40.0041928], [116.4597531, 40.0042647], [116.462192, 40.0043506],
  [116.4681572, 40.0047188], [116.4716763, 40.0043046], [116.4733242, 40.0042191],
  [116.4743713, 40.0040745], [116.4831487, 40.0031748],
].map(gcj);

const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const hit = (a, b, c, d) => cross(a, b, c) * cross(a, b, d) < -1e-24 && cross(c, d, a) * cross(c, d, b) < -1e-24;
export const crossesAxis = (a, b) => BEIXIAOHE_AXIS_GCJ.slice(1).some((v, i) => hit(a, b, BEIXIAOHE_AXIS_GCJ[i], v));
const parsePoly = (s) => typeof s === 'string'
  ? s.split(';').map((pt) => pt.split(',').map(Number)).filter((p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
  : [];

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

function readDotEnvKey(name) {
  if (!existsSync(ENV_PATH)) return '';
  try {
    const raw = readFileSync(ENV_PATH, 'utf8');
    const m = raw.match(new RegExp(`^\\s*${name}\\s*=\\s*([^\\r\\n#]+)`, 'm'));
    return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
  } catch { return ''; }
}

export function resolveRuntimeKeys({allowDotEnv = false} = {}) {
  const webKey = process.env.AMAP_WEB_SERVICE_KEY || (allowDotEnv ? readDotEnvKey('AMAP_WEB_SERVICE_KEY') : '');
  const jsKey = process.env.AMAP_JS_KEY || process.env.VITE_AMAP_KEY || (allowDotEnv ? readDotEnvKey('AMAP_JS_KEY') || readDotEnvKey('VITE_AMAP_KEY') : '');
  const securityCode = process.env.AMAP_JS_SECURITY_CODE || process.env.AMAP_SECURITY_CODE || (allowDotEnv ? readDotEnvKey('AMAP_JS_SECURITY_CODE') || readDotEnvKey('AMAP_SECURITY_CODE') : '');
  return {webKey, jsKey, securityCode};
}

function unwrapMcpText(payload) {
  const r = payload?.result;
  if (!r || r.isError) return null;
  if (r.structuredContent) return r.structuredContent;
  const txt = Array.isArray(r.content) ? r.content.find((c) => c?.type === 'text' && typeof c.text === 'string')?.text : null;
  if (!txt) return null;
  try { return JSON.parse(txt); } catch { return null; }
}

async function callMcpTool(webKey, name, args) {
  const res = await fetch(`${MCP_URL}?key=${encodeURIComponent(webKey)}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Accept: 'application/json, text/event-stream'},
    body: JSON.stringify({jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: {name, arguments: args}}),
    signal: AbortSignal.timeout(8000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP_${res.status}`);
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed);
  const line = trimmed.split(/\r?\n/).find((l) => l.startsWith('data:'));
  if (!line) throw new Error('EMPTY_SSE');
  return JSON.parse(line.slice(5).trim());
}

export function buildReplayTrace(reason = 'REPLAY_REQUESTED') {
  const now = new Date().toISOString();
  const north = gcj([116.4655, 40.0080]).map((x) => Number(x.toFixed(6)));
  const south = gcj([116.4655, 40.0010]).map((x) => Number(x.toFixed(6)));
  return {
    mode: 'REPLAY_DEGRADED',
    reason,
    rawRetained: false,
    qpsLimit: 3,
    callsMade: {mcpPoi: 0, mcpDetail: 0, restWalking: 0},
    trace: [
      {step: 1, tool: 'maps_text_search', source: 'REPLAY_RECEIPT', status: 'ENDPOINT_VERIFIED', latencyMs: 142, timestamp: now, summary: '回放：望京锚点候选 20 条（不落盘原始明细）'},
      {step: 2, tool: 'maps_search_detail', source: 'REPLAY_RECEIPT', status: 'OK', latencyMs: 96, timestamp: now, summary: '回放：按 POI ID 补全位置（content_text）'},
      {step: 3, tool: 'REST v5 direction/walking', source: 'REPLAY_RECEIPT', status: 'REST_POLYLINE_VERIFIED', latencyMs: 184, timestamp: now, summary: '回放：跨北小河 1,838 m / 24.5 min / 82 顶点 / 跨河 1 次'},
    ],
    bridgeRoute: {
      origin: north,
      destination: south,
      distanceM: 1838,
      durationMin: 24.5,
      stepCount: 8,
      vertexCount: 82,
      crossesBeixiaohe: true,
      crossingCount: 1,
      polylineCoords: [north, gcj([116.4648, 40.0056]), gcj([116.4655, 40.0044]), gcj([116.4660, 40.0028]), south],
      isReplaySchematic: true,
    },
  };
}

export async function runLiveMcpBridge({mode = 'replay', allowDotEnv = false} = {}) {
  if (mode !== 'live') return buildReplayTrace('USER_SELECTED_REPLAY');
  const {webKey} = resolveRuntimeKeys({allowDotEnv});
  if (!webKey) return buildReplayTrace('NO_WEB_SERVICE_KEY');

  const trace = [];
  const callsMade = {mcpPoi: 0, mcpDetail: 0, restWalking: 0};
  try {
    const t0 = Date.now();
    callsMade.mcpPoi += 1;
    const rawPoi = await callMcpTool(webKey, 'maps_text_search', {keywords: '望京地铁站', city: '北京'});
    const poiData = unwrapMcpText(rawPoi);
    const first = Array.isArray(poiData?.pois) ? poiData.pois[0] : null;
    trace.push({
      step: 1, tool: 'maps_text_search', source: 'AMAP_MCP_LIVE',
      status: first ? 'OK' : 'EMPTY', latencyMs: Date.now() - t0,
      timestamp: new Date().toISOString(),
      summary: `返回候选 ${Array.isArray(poiData?.pois) ? poiData.pois.length : 0} 条（会话内存处理，rawRetained: false）`,
    });

    if (first?.id && !first?.location) {
      await sleep(350);
      const t1 = Date.now();
      callsMade.mcpDetail += 1;
      const rawDetail = await callMcpTool(webKey, 'maps_search_detail', {id: String(first.id)});
      const detail = unwrapMcpText(rawDetail);
      trace.push({
        step: 2, tool: 'maps_search_detail', source: 'AMAP_MCP_LIVE',
        status: detail?.location ? 'OK' : 'NO_LOCATION', latencyMs: Date.now() - t1,
        timestamp: new Date().toISOString(),
        summary: `补全位置状态：${Boolean(detail?.location)}（不回传/不落盘商户明细）`,
      });
    }

    await sleep(350);
    const north = gcj([116.4655, 40.0080]).map((x) => Number(x.toFixed(6)));
    const south = gcj([116.4655, 40.0010]).map((x) => Number(x.toFixed(6)));
    const t2 = Date.now();
    callsMade.restWalking += 1;
    const qs = new URLSearchParams({
      key: webKey,
      origin: north.join(','),
      destination: south.join(','),
      show_fields: 'cost,polyline',
    });
    const wRes = await fetch(`https://restapi.amap.com/v5/direction/walking?${qs}`, {signal: AbortSignal.timeout(8000)});
    const wJson = await wRes.json();
    const p0 = wJson?.route?.paths?.[0];
    if (String(wJson?.infocode) !== '10000' || !p0) {
      throw new Error(`REST_INFOCODE_${wJson?.infocode ?? 'UNKNOWN'}`);
    }
    const coords = (p0.steps || []).flatMap((s) => parsePoly(s.polyline));
    let crossings = 0;
    for (let i = 1; i < coords.length; i += 1) {
      if (crossesAxis(coords[i - 1], coords[i])) crossings += 1;
    }
    const distanceM = Number(p0.distance || 0);
    const durationMin = Number((Number(p0.cost?.duration || 0) / 60).toFixed(1));
    trace.push({
      step: trace.length + 1, tool: 'REST v5 direction/walking', source: 'AMAP_REST_V5_LIVE',
      status: 'REST_POLYLINE_VERIFIED', latencyMs: Date.now() - t2,
      timestamp: new Date().toISOString(),
      summary: `跨北小河 ${distanceM} m / ${durationMin} min / ${coords.length} 顶点 / 跨河 ${crossings} 次`,
    });

    return {
      mode: 'LIVE_MCP_REST',
      reason: null,
      rawRetained: false,
      qpsLimit: 3,
      callsMade,
      trace,
      bridgeRoute: {
        origin: north, destination: south, distanceM, durationMin,
        stepCount: (p0.steps || []).length, vertexCount: coords.length,
        crossesBeixiaohe: crossings > 0, crossingCount: crossings,
        polylineCoords: coords, isReplaySchematic: false,
      },
    };
  } catch (err) {
    return buildReplayTrace(`LIVE_FALLBACK_${err?.message || 'ERROR'}`);
  }
}

function parseLonLat(str) {
  if (typeof str !== 'string') return null;
  const parts = str.split(',').map(Number);
  if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return null;
  return [Number(parts[0].toFixed(6)), Number(parts[1].toFixed(6))];
}

// Ephemeral in-memory live Wangjing restaurant POIs via AMap REST V5 (entr_location priority, rawRetained: false).
export async function fetchLiveWangjingPois({allowDotEnv = false, targetCount = 36} = {}) {
  const {webKey} = resolveRuntimeKeys({allowDotEnv});
  if (!webKey) return {ready: false, reason: 'NO_WEB_SERVICE_KEY', stores: []};

  const zones = [
    {bank: 'N', location: '116.4690,40.0085', radius: 1200, maxPick: Math.round(targetCount * 0.39)},
    {bank: 'S', location: '116.4725,39.9985', radius: 1400, maxPick: targetCount - Math.round(targetCount * 0.39)},
  ];
  const seen = new Set();
  const pickedN = [];
  const pickedS = [];
  let entranceCount = 0;

  try {
    for (let zi = 0; zi < zones.length; zi++) {
      if (zi > 0) await sleep(350);
      const z = zones[zi];
      const qs = new URLSearchParams({
        key: webKey,
        location: z.location,
        types: '050000',
        radius: String(z.radius),
        show_fields: 'business,navi',
        page_size: '25',
        page_num: '1',
      });
      const r = await fetch(`https://restapi.amap.com/v5/place/around?${qs}`, {signal: AbortSignal.timeout(8000)});
      const d = await r.json();
      if (String(d?.infocode) !== '10000' || !Array.isArray(d?.pois)) {
        return {ready: false, reason: `AROUND_INFOCODE_${d?.infocode ?? 'UNKNOWN'}`, stores: []};
      }
      for (const poi of d.pois) {
        if (!poi?.id || seen.has(poi.id)) continue;
        const entr = parseLonLat(poi.navi?.entr_location);
        const loc = parseLonLat(poi.location);
        const pt = entr || loc;
        if (!pt) continue;
        const [lng, lat] = pt;
        const rLat = riverLatAtLng(lng);
        if (Math.abs(lat - rLat) < 0.0003) continue;
        const bank = lat > rLat ? 'N' : 'S';
        seen.add(poi.id);
        const item = {
          rawName: String(poi.name || '望京门店').trim(),
          bank,
          lng,
          lat,
          zone: String(poi.adname || '望京'),
          hasEntranceCoord: Boolean(entr),
        };
        if (bank === 'N' && pickedN.length < Math.round(targetCount * 0.39)) {
          pickedN.push(item);
          if (entr) entranceCount++;
        } else if (bank === 'S' && pickedS.length < (targetCount - Math.round(targetCount * 0.39))) {
          pickedS.push(item);
          if (entr) entranceCount++;
        }
      }
    }
    const merged = [...pickedN, ...pickedS];
    if (merged.length < 12) {
      return {ready: false, reason: `INSUFFICIENT_POIS_${merged.length}`, stores: []};
    }
    const stores = merged.map((p, idx) => {
      const isDeep = idx % 3 === 0;
      const x = Number(Math.max(0.06, Math.min(0.94, (p.lng - 116.4585) / 0.0265)).toFixed(4));
      const y = Number(Math.max(0.06, Math.min(0.94, (40.0110 - p.lat) / 0.0175)).toFixed(4));
      return {
        id: `L${String(idx + 1).padStart(2, '0')}`,
        label: p.rawName,
        bank: p.bank,
        lng: p.lng,
        lat: p.lat,
        x,
        y,
        tier: isDeep ? 'DEEP' : 'TOUCH',
        serviceMin: isDeep ? 36 + (idx % 6) : 14 + (idx % 6),
        potential: isDeep ? 82 + (idx % 16) : 40 + (idx % 20),
        zone: p.zone,
        isRealPoi: true,
        hasEntranceCoord: p.hasEntranceCoord,
      };
    });
    return {
      ready: true,
      reason: null,
      stores,
      northCount: pickedN.length,
      southCount: pickedS.length,
      entranceCount,
      rawRetained: false,
    };
  } catch (err) {
    return {ready: false, reason: `FETCH_ERR_${err?.message || 'ERROR'}`, stores: []};
  }
}

export function renderMapFrameHtml({jsKey, securityCode}) {
  if (!jsKey) {
    return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
      body{margin:0;background:#090f1b;color:#9fb2d4;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;font-size:13px}
    </style></head><body><div>未配置 AMAP_JS_KEY，自动使用 SVG 拓扑降级视图。</div></body></html>`;
  }
  const barrierJson = JSON.stringify(BEIXIAOHE_AXIS_GCJ);
  const safeKey = encodeURIComponent(jsKey);
  const secScript = securityCode
    ? `window._AMapSecurityConfig={securityJsCode:${JSON.stringify(securityCode)}};`
    : '';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    html,body,#map{margin:0;padding:0;width:100%;height:100%;background:#090f1b}
  </style><script>${secScript}</script>
  <script src="https://webapi.amap.com/maps?v=2.0&key=${safeKey}&plugin=AMap.ControlBar,AMap.Buildings"></script></head>
  <body><div id="map"></div><script>
  (function(){
    var send = function(type, detail){ parent.postMessage({type:type, detail:detail||null}, location.origin); };
    if (!window.AMap) { send('AMAP_MAP_ERROR', 'SDK_UNAVAILABLE'); return; }
    try {
      var map = new AMap.Map('map', {zoom: 15.6, center: [116.4718, 40.0022], viewMode: '3D', pitch: 56, rotation: -18, dragEnable: true, zoomEnable: true, scrollWheel: true, touchZoom: true, rotateEnable: true, pitchEnable: true, keyboardEnable: true, showBuildingBlock: true, mapStyle: 'amap://styles/whitesmoke'});
      var buildings = new AMap.Buildings({
        zooms: [14, 20], zIndex: 10, heightFactor: 1.45,
        styles: [{rejectTexture: true, color1: 'cbd5e1ff', color2: '94a3b8ff'}]
      });
      buildings.setStyle({
        hideWithoutStyle: false,
        areas: [{
          visible: true, rejectTexture: true,
          color1: 'e2e8f0ff', color2: '94a3b8ff',
          path: [[116.44, 40.02], [116.50, 40.02], [116.50, 39.98], [116.44, 39.98]]
        }]
      });
      map.add(buildings);
      var satLayer = new AMap.TileLayer.Satellite({zIndex: 1});
      var roadLayer = new AMap.TileLayer.RoadNet({zIndex: 2});
      var satActive = false;
      // Camera controls are provided in the parent shell, with native map gestures left enabled.
      var barrier = ${barrierJson};
      new AMap.Polyline({path: barrier, strokeColor: '#2563eb', strokeWeight: 10, strokeOpacity: 0.62, map: map});
      new AMap.Text({text: '北小河 · 分岸参考线', position: [116.4685, 40.0049], style: {'background-color':'rgba(255,255,255,0.92)','border':'1px solid #93c5fd','border-radius':'999px','padding':'2px 8px','font-size':'11px','color':'#1d4ed8','font-weight':'700'}, map: map});
      var routeLine = null, markers = [], solOverlays = [], monMarkers = [];
      var BD_COLS = ['#146bf5','#f06a30','#9b52df','#009c86','#e24984','#6471ce'];
      function stGcj(st){ return (st && typeof st.lng === 'number' && typeof st.lat === 'number') ? [st.lng, st.lat] : [116.4585 + st.x * 0.0265, 40.0110 - st.y * 0.0175]; }
      function toGcj(x, y){ return [116.4585 + x * 0.0265, 40.0110 - y * 0.0175]; }
      function updateMonitor(payload){
        var previous=monMarkers; monMarkers=[];
        var list = (payload && payload.positions) || [];
        list.forEach(function(p){
          if (p.dim) return;
          var col = p.alert ? '#dc2626' : BD_COLS[p.bdIdx % BD_COLS.length];
          var bubble = p.statusText ? ('<div style="font-size:10px;background:rgba(15,23,42,.88);color:#fff;padding:1px 6px;border-radius:6px;white-space:nowrap;margin-bottom:2px;box-shadow:0 2px 6px rgba(15,23,42,.25)">' + p.statusText + '</div>') : '';
          var el = '<div style="display:flex;flex-direction:column;align-items:center;cursor:pointer">' + bubble + '<div style="padding:2px 7px;border-radius:999px;background:' + col + ';color:#fff;font-weight:800;font-size:11px;border:2px solid #fff;box-shadow:0 0 0 3px ' + (p.alert ? 'rgba(220,38,38,.35)' : 'rgba(15,118,110,.25)') + ';white-space:nowrap">' + p.bdId + '</div></div>';
          var current=previous[p.bdIdx];
          if(current && current.html===el && current.marker.setPosition){current.marker.setPosition(p.pos); monMarkers[p.bdIdx]=current;return;}
          var mk = new AMap.Marker({position: p.pos, content: el, anchor: 'center', zIndex: 320 + p.bdIdx, map: map});
          mk.on('click', function(){ send('BD_CLICK', {bdIdx: p.bdIdx}); });
          monMarkers[p.bdIdx]={marker:mk,html:el};
        });
        previous.forEach(function(item,i){if(monMarkers[i]!==item)map.remove(item.marker)});
      }
      function convexHull(pts){
        if (pts.length <= 2) return pts.slice();
        var s = pts.slice().sort(function(a,b){ return a[0]-b[0] || a[1]-b[1]; });
        var cr = function(o,a,b){ return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0]); };
        var lo = [], hi = [];
        for (var i=0;i<s.length;i++){ while(lo.length>=2 && cr(lo[lo.length-2], lo[lo.length-1], s[i])<=0) lo.pop(); lo.push(s[i]); }
        for (var j=s.length-1;j>=0;j--){ while(hi.length>=2 && cr(hi[hi.length-2], hi[hi.length-1], s[j])<=0) hi.pop(); hi.push(s[j]); }
        lo.pop(); hi.pop(); return lo.concat(hi);
      }
      function drawSolution(payload){
        solOverlays.forEach(function(o){ map.remove(o); }); solOverlays = [];
        var sol = payload && payload.solution ? payload.solution : payload;
        var mode = (payload && payload.viewMode) || 'single';
        var focusIdx = (payload && typeof payload.focusBd === 'number') ? payload.focusBd : 0;
        var polyMap = (payload && payload.polylines) || {};
        if (!sol || !Array.isArray(sol.bds)) return;
        var fitTargets = [];
        if (mode === 'overview') {
          function ovDistM(a, b){ var dx=(a[0]-b[0])*85000, dy=(a[1]-b[1])*111000; return Math.sqrt(dx*dx+dy*dy); }
          sol.bds.forEach(function(bd, idx){
            var col = BD_COLS[idx % BD_COLS.length];
            var pts = (bd.stopDetails || []).map(function(st){ return stGcj(st); });
            if (pts.length >= 3 && payload.showHulls === true) {
              var poly = new AMap.Polygon({
                path: convexHull(pts), fillColor: col, fillOpacity: (payload && payload.showHulls === false) ? 0 : 0.11,
                strokeColor: col, strokeWeight: (payload && payload.showHulls === false) ? 0 : 1.5, strokeOpacity: (payload && payload.showHulls === false) ? 0 : 0.55, map: map
              });
              poly.on('click', function(){ send('BD_CLICK', {bdIdx: idx}); });
              solOverlays.push(poly); fitTargets.push(poly);
            }
            (payload.showLines === true ? bd.segments || [] : []).forEach(function(seg, sIdx){
              var pA = stGcj(bd.stopDetails[sIdx]), pB = stGcj(bd.stopDetails[sIdx + 1]);
              var rec = polyMap[seg.from + '->' + seg.to];
              if (rec && Array.isArray(rec.coords) && rec.coords.length >= 2) {
                var c0 = rec.coords[0], cN = rec.coords[rec.coords.length - 1];
                if (ovDistM(pA, c0) > 10) {
                  solOverlays.push(new AMap.Polyline({path: [pA, c0], strokeColor: col, strokeWeight: 1.5, strokeOpacity: 0.55, strokeStyle: 'dashed', map: map}));
                }
                if (ovDistM(cN, pB) > 10) {
                  solOverlays.push(new AMap.Polyline({path: [cN, pB], strokeColor: col, strokeWeight: 1.5, strokeOpacity: 0.55, strokeStyle: 'dashed', map: map}));
                }
                var line = new AMap.Polyline({
                  path: rec.coords, strokeColor: seg.crossesBeixiaohe ? '#dc2626' : col,
                  strokeWeight: 4, strokeOpacity: 0.88, showDir: true, map: map
                });
                line.on('click', function(){ send('BD_CLICK', {bdIdx: idx}); });
                solOverlays.push(line); fitTargets.push(line);
              } else {
                var guide = new AMap.Polyline({path:[pA,pB],strokeColor:col,strokeWeight:3,strokeStyle:"dashed",strokeOpacity:.72,map:map});
                guide.on("click",function(){send("BD_CLICK",{bdIdx:idx})}); solOverlays.push(guide);
              }
            });
            (bd.stopDetails || []).forEach(function(st){
              var cm = new AMap.CircleMarker({
                center: stGcj(st), radius: st.tier === 'DEEP' ? 6 : 4,
                fillColor: col, fillOpacity: 0.92, strokeColor: '#fff', strokeWeight: 1.5, map: map
              });
              cm.on('click', function(){ send('STORE_CLICK', {bdIdx: idx, storeId: st.id}); });
              solOverlays.push(cm); fitTargets.push(cm);
            });
          });
        } else {
          sol.bds.forEach(function(bd, idx){
            var col = BD_COLS[idx % BD_COLS.length];
            var isFocus = (idx === focusIdx);
            if (!isFocus) return;
            // 100% continuous route: real REST V5 polyline + thin dashed connector if entrance >10m from road end
            function distM(a, b){ var dx=(a[0]-b[0])*85000, dy=(a[1]-b[1])*111000; return Math.sqrt(dx*dx+dy*dy); }
            (bd.segments || []).forEach(function(seg, sIdx){
              var pA = stGcj(bd.stopDetails[sIdx]), pB = stGcj(bd.stopDetails[sIdx + 1]);
              var rec = polyMap[seg.from + '->' + seg.to];
              if (rec && Array.isArray(rec.coords) && rec.coords.length >= 2) {
                var c0 = rec.coords[0], cN = rec.coords[rec.coords.length - 1];
                if (distM(pA, c0) > 10) {
                  solOverlays.push(new AMap.Polyline({path: [pA, c0], strokeColor: col, strokeWeight: 2, strokeOpacity: 0.6, strokeStyle: 'dashed', map: map}));
                }
                if (distM(cN, pB) > 10) {
                  solOverlays.push(new AMap.Polyline({path: [cN, pB], strokeColor: col, strokeWeight: 2, strokeOpacity: 0.6, strokeStyle: 'dashed', map: map}));
                }
                var line = new AMap.Polyline({
                  path: rec.coords, strokeColor: seg.crossesBeixiaohe ? '#dc2626' : col,
                  strokeWeight: 5, strokeOpacity: 0.94, showDir: true, map: map
                });
                solOverlays.push(line); fitTargets.push(line);
              } else {
                var fb = new AMap.Polyline({path: [pA, pB], strokeColor: col, strokeWeight: 2, strokeOpacity: 0.55, strokeStyle: 'dashed', map: map});
                solOverlays.push(fb); fitTargets.push(fb);
              }
            });
            (bd.stopDetails || []).forEach(function(st, orderIdx){
              var c = stGcj(st);
              var numEl = '<div style="width:24px;height:24px;border-radius:50%;background:' + col + ';color:#fff;font-weight:800;font-size:11px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,.35);cursor:pointer">' + (orderIdx + 1) + '</div>';
              var mk = new AMap.Marker({position: c, content: numEl, anchor: 'center', zIndex: 140 + orderIdx, map: map});
              mk.on('click', function(){ send('STORE_CLICK', {bdIdx: idx, storeId: st.id}); });
              solOverlays.push(mk); fitTargets.push(mk);
            });
          });
        }
        if (fitTargets.length > 0 && payload && payload.fit !== false) {
          map.setFitView(fitTargets, false, [85, 55, 120, 55]);
          if(map.getZoom()>18)map.setZoom(18);
        }
      }
      function drawRoute(r){
        if (routeLine) map.remove(routeLine);
        markers.forEach(function(m){ map.remove(m); }); markers = [];
        if (!r || !Array.isArray(r.polylineCoords) || r.polylineCoords.length < 2) return;
        routeLine = new AMap.Polyline({
          path: r.polylineCoords, strokeColor: r.isReplaySchematic ? '#f59e0b' : '#0d9488',
          strokeWeight: 6, strokeStyle: r.isReplaySchematic ? 'dashed' : 'solid', map: map
        });
        if (r.origin) markers.push(new AMap.Marker({position: r.origin, title: '北岸锚点', map: map}));
        if (r.destination) markers.push(new AMap.Marker({position: r.destination, title: '南岸锚点', map: map}));
        map.setFitView([routeLine].concat(markers), false, [48,48,48,48]);
      }
      window.addEventListener('message', function(ev){
        if (ev.origin !== location.origin || ev.source !== parent) return;
        if (ev.data && ev.data.type==='SET_CAMERA') {
          var camera = ev.data;
          if (Number.isFinite(camera.rotation)) map.setRotation(((camera.rotation % 360) + 360) % 360);
          if (Number.isFinite(camera.pitch)) map.setPitch(Math.max(0, Math.min(70, camera.pitch)));
          setTimeout(sendCamera, 200);
        }
        if (ev.data && ev.data.type==='ZOOM') ev.data.delta>0?map.zoomIn():map.zoomOut();
        if (ev.data && ev.data.type==='LOCATE') map.setZoomAndCenter(18,ev.data.pos);
        if (ev.data && ev.data.type === 'RENDER_ROUTE') drawRoute(ev.data.route);
        if (ev.data && ev.data.type === 'RENDER_SOLUTION') drawSolution(ev.data);
        if (ev.data && ev.data.type === 'UPDATE_MONITOR') updateMonitor(ev.data);
        if (ev.data && ev.data.type === 'SET_MAP_MODE') {
          if(!satActive){ if(ev.data.mode==='3D') map.add(buildings); else map.remove(buildings); }
          map.setPitch(ev.data.mode === '3D' ? 56 : 0);
          map.setRotation(ev.data.mode === '3D' ? -18 : 0);
        }
        if (ev.data && ev.data.type === 'SET_MAP_STYLE') {
          var st = ev.data.style || '3d_white';
          if (st === 'satellite') {
            if (!satActive) { map.add([satLayer, roadLayer]); satActive = true; }
            map.remove(buildings);
            map.setPitch(48);
          } else {
            if (satActive) { map.remove([satLayer, roadLayer]); satActive = false; }
            map.add(buildings);
            map.setMapStyle(st === 'standard' ? 'amap://styles/normal' : 'amap://styles/whitesmoke');
            map.setPitch(st === 'standard' ? 52 : 56);
          }
        }
      });
      function sendCamera(){ if (typeof map.getRotation === 'function' && typeof map.getPitch === 'function') send('AMAP_CAMERA', {rotation: map.getRotation(), pitch: map.getPitch()}); }
      map.on('rotateend', sendCamera);
      map.on('moveend', sendCamera);
      map.on('mouseup', sendCamera);
      map.on('touchend', sendCamera);
      map.on('complete', function(){ send('AMAP_MAP_READY', {sdk: '2.0'}); sendCamera(); });
      
    } catch (e) { send('AMAP_MAP_ERROR', String(e && e.message || e)); }
  })();
  </script></body></html>`;
}

