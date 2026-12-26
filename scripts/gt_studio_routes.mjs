// Session-memory REST V5 walking geometry. No persistent cache or key logging.
const CACHE_TTL_MS = 5 * 60_000;
const CACHE_LIMIT = 400;
const REQUEST_GAP_MS = 350;
const cache = new Map();
let requestGate = Promise.resolve();
let lastRequestStart = 0;

const validPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
  p[0] >= 116.42 && p[0] <= 116.53 && p[1] >= 39.96 && p[1] <= 40.04;
const validId = (s) => typeof s === 'string' && /^[A-Za-z0-9_.:-]{1,80}$/.test(s);
const distance = (a, b) => {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad, dLng = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.min(1, h)));
};
const coordinateKey = (s) => JSON.stringify([s.fromGcj, s.toGcj]);
function wait(ms, signal) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, ms);
    signal?.addEventListener('abort', abort, {once: true});
  });
}
async function takeRequestTurn(signal) {
  const turn = requestGate.then(async () => {
    let remaining = lastRequestStart + REQUEST_GAP_MS - Date.now();
    while (remaining > 0) {
      await wait(remaining, signal);
      remaining = lastRequestStart + REQUEST_GAP_MS - Date.now();
    }
    signal?.throwIfAborted();
    lastRequestStart = Date.now();
  });
  requestGate = turn.catch(() => {});
  await turn;
}
function readCache(key) {
  const rec = cache.get(key);
  if (!rec) return null;
  if (rec.expires <= Date.now()) { cache.delete(key); return null; }
  return structuredClone(rec.value);
}
function saveCache(key, value) {
  for (const [k, rec] of cache) if (rec.expires <= Date.now()) cache.delete(k);
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  cache.set(key, {expires: Date.now() + CACHE_TTL_MS, value: structuredClone(value)});
}
function parseRoute(data, segment) {
  if (String(data?.infocode) !== '10000') {
    const code = String(data?.infocode || 'UNKNOWN');
    // Only expose the numeric status. Provider text can contain credentials.
    return {reason: /^\d{5}$/.test(code) ? `AMAP_${code}` : 'AMAP_REJECTED'};
  }
  const path = data?.route?.paths?.[0];
  if (!path || !Array.isArray(path.steps) || !path.steps.length) return {reason: 'NO_ROUTE'};
  const durationSeconds = Number(path.cost?.duration), distanceM = Number(path.distance);
  if (!Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400 ||
      !Number.isFinite(distanceM) || distanceM <= 0 || distanceM > 50_000) return {reason: 'INVALID_COST'};
  const coords = [];
  for (const step of path.steps) {
    if (typeof step.polyline !== 'string') return {reason: 'INVALID_GEOMETRY'};
    const points = step.polyline.split(';').map((p) => p.split(',').map((n) => n.trim() === '' ? NaN : Number(n)));
    if (!points.length || !points.every(validPoint)) return {reason: 'INVALID_GEOMETRY'};
    if (coords.length && distance(coords.at(-1), points[0]) > 20) return {reason: 'DISCONNECTED_STEPS'};
    for (const p of points) if (!coords.length || p[0] !== coords.at(-1)[0] || p[1] !== coords.at(-1)[1]) coords.push(p);
  }
  if (coords.length < 2) return {reason: 'INVALID_GEOMETRY'};
  if (distance(coords[0], segment.fromGcj) > 80 || distance(coords.at(-1), segment.toGcj) > 80) return {reason: 'ENDPOINT_MISMATCH'};
  let geometryM = 0;
  for (let i = 1; i < coords.length; i++) geometryM += distance(coords[i - 1], coords[i]);
  if (geometryM > distanceM * 1.35 + 80 || distanceM > geometryM * 1.8 + 150) return {reason: 'DISTANCE_MISMATCH'};
  return {value: {durationMin: Number((durationSeconds / 60).toFixed(2)), distanceM, coords}};
}

/** Each request is validated and rate limited, including failed upstream calls. */
export async function routeBatch(payload = {}, {webKey, signal, fetchImpl = fetch} = {}) {
  const polylines = Object.create(null), failures = [];
  const stats = {cacheHit: 0, liveFetched: 0, degraded: 0};
  const result = (reason = null) => ({polylines, stats, failures, reason});
  const segments = payload?.segments;
  if (!Array.isArray(segments)) return result('INVALID_SEGMENTS');
  if (segments.length > 60) { stats.degraded = segments.length; return result('TOO_MANY_SEGMENTS'); }
  const seen = new Map();
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    const key = validId(segment?.from) && validId(segment?.to) ? `${segment.from}->${segment.to}` : `index:${i}`;
    const fail = (reason) => { stats.degraded++; failures.push({key, reason}); };
    if (signal?.aborted) {
      for (let j = i; j < segments.length; j++) {
        const s = segments[j]; stats.degraded++;
        failures.push({key: validId(s?.from) && validId(s?.to) ? `${s.from}->${s.to}` : `index:${j}`, reason: 'ABORTED'});
      }
      return result('ABORTED');
    }
    if (!validId(segment?.from) || !validId(segment?.to) || segment.from === segment.to ||
        !validPoint(segment.fromGcj) || !validPoint(segment.toGcj) || distance(segment.fromGcj, segment.toGcj) < 0.5) {
      fail('INVALID_SEGMENT'); continue;
    }
    const coordKey = coordinateKey(segment);
    if (seen.has(key) && seen.get(key) !== coordKey) { fail('CONFLICTING_SEGMENT_ID'); continue; }
    seen.set(key, coordKey);
    let value = readCache(coordKey);
    if (value) { polylines[key] = value; stats.cacheHit++; continue; }
    if (typeof webKey !== 'string' || !webKey.trim()) { fail('NO_WEB_SERVICE_KEY'); continue; }
    try {
      await takeRequestTurn(signal);
      // A concurrent batch may have fetched this edge while this batch waited.
      value = readCache(coordKey);
      if (value) { polylines[key] = value; stats.cacheHit++; continue; }
      const requestSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(7000)]) : AbortSignal.timeout(7000);
      const qs = new URLSearchParams({key: webKey, origin: segment.fromGcj.join(','), destination: segment.toGcj.join(','), show_fields: 'cost,polyline'});
      const response = await fetchImpl(`https://restapi.amap.com/v5/direction/walking?${qs}`, {signal: requestSignal});
      requestSignal.throwIfAborted();
      if (!response.ok) { fail(Number.isInteger(response.status) ? `HTTP_${response.status}` : 'HTTP_ERROR'); continue; }
      const data = await response.json();
      requestSignal.throwIfAborted();
      const parsed = parseRoute(data, segment);
      if (!parsed.value) { fail(parsed.reason); continue; }
      saveCache(coordKey, parsed.value);
      polylines[key] = structuredClone(parsed.value);
      stats.liveFetched++;
    } catch (error) {
      fail(signal?.aborted ? 'ABORTED' : error?.name === 'TimeoutError' ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR');
      if (signal?.aborted) {
        for (let j = i + 1; j < segments.length; j++) { stats.degraded++; failures.push({key: `index:${j}`, reason: 'ABORTED'}); }
        return result('ABORTED');
      }
    }
  }
  return result(stats.degraded ? stats.liveFetched + stats.cacheHit ? 'PARTIAL' : failures[0]?.reason || 'NO_ROUTES' : null);
}
