let state = {rotation: -18, pitch: 56, open: false}
let latest = null
let installed = false
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))
const normalize = n => ((n % 360) + 360) % 360

function refresh() {
  const root = document.getElementById('map-camera')
  if (!root) return
  root.querySelector('.camera-needle').style.transform = 'rotate(' + -state.rotation + 'deg)'
  root.querySelector('.camera-toggle').setAttribute('aria-expanded', String(state.open))
  root.querySelector('.camera-panel').hidden = !state.open
  root.querySelector('.camera-rotation').textContent = Math.round(normalize(state.rotation)) + '°'
  const input = root.querySelector('input')
  if (document.activeElement !== input) input.value = Math.round(state.pitch)
  root.querySelector('output').textContent = Math.round(state.pitch) + '°'
}

function apply(rotation, pitch) {
  state.rotation = normalize(rotation)
  state.pitch = clamp(pitch, 0, 70)
  latest.post('SET_CAMERA', {rotation: state.rotation, pitch: state.pitch})
  refresh()
}

/** Call after rebuilding #tools and after the map becomes ready. */
export function camera({post, mapReady, mapStyle, frame, flat}) {
  latest = {post, mapReady, mapStyle, frame, flat}
  document.getElementById('map-camera')?.remove()
  if (!mapReady || mapStyle === 'diagram') return
  if (!document.getElementById('map-camera-style')) {
    const style = document.createElement('style')
    style.id = 'map-camera-style'
    style.textContent = `
      #map-camera{position:absolute;right:21px;top:171px;z-index:4;display:flex;align-items:flex-start;gap:8px;color:#263c58;font-size:12px}
      #map-camera button{font:inherit;border:0;cursor:pointer;color:inherit}
      #map-camera .camera-toggle{width:43px;height:43px;border-radius:50%;padding:0;background:#fffffff5;box-shadow:0 2px 12px #1c2f4826;position:relative;touch-action:none}
      #map-camera .camera-needle{position:absolute;inset:0;display:grid;place-items:center;font-size:23px;line-height:1;color:#176bf6;pointer-events:none}
      #map-camera .camera-needle:before{content:'N';position:absolute;top:2px;font-size:9px;font-weight:700;color:#34475f}
      #map-camera .camera-panel{width:205px;padding:13px 14px;border:1px solid white;background:#fffffff5;box-shadow:0 3px 18px #1c2f4820;border-radius:16px;backdrop-filter:blur(15px)}
      #map-camera .camera-panel[hidden]{display:none}
      #map-camera .camera-row{display:flex;gap:7px;align-items:center;justify-content:space-between;margin:0 0 8px}
      #map-camera .camera-row button{padding:5px 11px;background:#edf4ff;border-radius:9px;min-width:33px;font-size:15px}
      #map-camera input{width:100%;accent-color:#146bf5;margin:4px 0 10px;cursor:pointer}
      #map-camera .camera-reset{background:#edf4ff;border-radius:9px;padding:6px 10px;width:100%;color:#145fc6}
      #map-camera small{display:block;color:#68788c;font-size:10px;line-height:1.65;margin-top:8px}
      @media(max-width:800px){#map-camera{top:58px;right:9px;gap:6px}#map-camera .camera-toggle{width:34px;height:34px}#map-camera .camera-needle{font-size:19px}#map-camera .camera-needle:before{top:0;font-size:8px}#map-camera .camera-panel{width:182px;padding:10px 12px}}
    `
    document.head.append(style)
  }
  if (!installed) {
    installed = true
    window.addEventListener('message', e => {
      const iframe = typeof latest?.frame === 'function' ? latest.frame() : latest?.frame
      if (e.origin !== location.origin || e.source !== iframe?.contentWindow || e.data?.type !== 'AMAP_CAMERA') return
      const d = e.data.detail
      if (Number.isFinite(d?.rotation)) state.rotation = d.rotation
      if (Number.isFinite(d?.pitch)) state.pitch = d.pitch
      refresh()
    })
  }
  const root = document.createElement('div')
  root.id = 'map-camera'
  root.innerHTML = `<div class="camera-panel" hidden><div class="camera-row"><b>视角</b><span class="camera-rotation"></span></div><div class="camera-row"><button type="button" aria-label="向左旋转">↶</button><span>旋转方向</span><button type="button" aria-label="向右旋转">↷</button></div><label class="camera-row">俯仰角度<output></output></label><input type="range" min="0" max="70" step="1" aria-label="地图俯仰角度"><button type="button" class="camera-reset">朝北 · 默认视角</button><small>拖动罗盘旋转。地图可直接拖动，双指缩放旋转，鼠标右键拖动调整视角。</small></div><button type="button" class="camera-toggle" aria-label="展开地图视角，拖动旋转" aria-expanded="false"><span class="camera-needle">▲</span></button>`
  document.getElementById('tools')?.append(root)
  const toggle = root.querySelector('.camera-toggle')
  const arrows = root.querySelectorAll('.camera-row button')
  arrows[0].onclick = () => apply(state.rotation - 20, state.pitch)
  arrows[1].onclick = () => apply(state.rotation + 20, state.pitch)
  root.querySelector('input').oninput = e => apply(state.rotation, Number(e.target.value))
  root.querySelector('.camera-reset').onclick = () => apply(0, latest.flat ? 0 : latest.mapStyle === 'satellite' ? 48 : 56)
  let drag = null
  toggle.onpointerdown = e => {
    drag = {x: e.clientX, rotation: state.rotation, moved: false}
    toggle.setPointerCapture(e.pointerId)
  }
  toggle.onpointermove = e => {
    if (!drag) return
    const dx = e.clientX - drag.x
    if (Math.abs(dx) < 3 && !drag.moved) return
    drag.moved = true
    apply(drag.rotation + dx * 1.8, state.pitch)
  }
  toggle.onpointerup = () => {
    if (!drag?.moved) { state.open = !state.open; refresh() }
    drag = null
  }
  toggle.onpointercancel = () => { drag = null }
  toggle.onkeydown = e => {
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      apply(state.rotation + (e.key === 'ArrowLeft' ? -10 : 10), state.pitch)
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      state.open = !state.open
      refresh()
    }
  }
  refresh()
}
