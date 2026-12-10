/**
 * <tenique-chef> · Tenique Robot Chef (hybrid approach)
 * --------------------------------------------------------------
 * Base: one illustration per state (transparent WebP, 1024×1024 canvas).
 * On top: light animated layers in CSS + SVG (floating, steam, sparkles…).
 * Every image shares the same square canvas, so the robot never
 * "jumps" when the state changes.
 *
 * Usage:
 *   <script type="module" src="/chef/chef-robot.js"></script>
 *   <tenique-chef state="wave" base="/chef/"></tenique-chef>
 *
 *   const chef = document.querySelector('tenique-chef');
 *   chef.state = 'stir';               // or chef.setAttribute('state', 'stir')
 *   chef.addEventListener('chef-change', e => console.log(e.detail.state));
 *
 * Attributes:
 *   state  → state key (see STATES below). Defaults to "idle".
 *   base   → image folder. Defaults to "/chef/".
 *   size   → optional CSS width (e.g. "280px"). Defaults to 100% of the container.
 *
 * Accessibility: honours prefers-reduced-motion (no animation, fade only).
 * Labels are in Spanish because they are read out to the user.
 */

/* ── 1. State table ──────────────────────────────────────────────────
 * img: base file inside `base` (every state has its own image).
 *      To swap one, drop `public/chef/<state>.webp` (1024×1024, transparent).
 * fx:  effect layers turned on above it (defined in OVERLAY).
 * motion: body animation (CSS class .m-<motion>).
 */
export const STATES = {
  idle: { label: 'Reposo', img: 'idle.webp', motion: 'breathe', fx: [] },
  wave: { label: 'Saluda', img: 'wave.webp', motion: 'wave', fx: ['wave'] },
  listen: { label: 'Escucha', img: 'listen.webp', motion: 'tilt', fx: [] },
  think: { label: 'Piensa', img: 'think.webp', motion: 'breathe', fx: [] },
  talk: { label: 'Habla', img: 'talk.webp', motion: 'talk', fx: ['bubble'] },
  perfect: { label: '¡Perfecto!', img: 'perfect.webp', motion: 'bounce', fx: ['sparkles'] },
  serve: { label: 'Sirve el plato', img: 'serve.webp', motion: 'present', fx: [] },
  stir: { label: 'Remueve la olla', img: 'stir.webp', motion: 'stir', fx: ['steam'] },
  cool: { label: 'Chulo', img: 'cool.webp', motion: 'groove', fx: ['sparkles', 'shine'] },
  love: { label: 'Le encanta', img: 'love.webp', motion: 'bounce', fx: ['hearts'] },
  alert: { label: 'Aviso de alergia', img: 'alert.webp', motion: 'shake', fx: [] },
}

/* ── 2. Effect layers (SVG in the 1024×1024 canvas coordinates) ──
 * Positions were measured on the original illustrations:
 * light bulb ≈ (640,230), cloud ≈ (800,265), waving mitt ≈ (190,500),
 * glasses ≈ (440–720, 450–530), pot ≈ (700,640).
 */
const OVERLAY = `
<svg class="fx" viewBox="0 0 1024 1024" aria-hidden="true">
  <defs>
    <radialGradient id="glow"><stop offset="0" stop-color="#FFE27A" stop-opacity=".9"/><stop offset="1" stop-color="#FFE27A" stop-opacity="0"/></radialGradient>
    <linearGradient id="shine" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <clipPath id="glasses"><rect x="440" y="448" width="280" height="84" rx="30"/></clipPath>
    <path id="star" d="M0-26 C3-6 6-3 26 0 C6 3 3 6 0 26 C-3 6 -6 3 -26 0 C-6-3 -3-6 0-26Z"/>
    <path id="heart" d="M0 14 C-22 0 -26 -14 -14 -20 C-6 -24 0 -18 0 -12 C0 -18 6 -24 14 -20 C26 -14 22 0 0 14Z"/>
  </defs>

  <!-- Think: pulsing light-bulb halo + rays -->
  <g data-fx="bulb">
    <circle class="pulse" cx="640" cy="225" r="95" fill="url(#glow)"/>
    <g class="rays" stroke="#F4C534" stroke-width="7" stroke-linecap="round">
      <path d="M640 140v-22M700 165l16-16M580 165l-16-16M722 222h22M558 222h-22"/>
    </g>
  </g>
  <!-- Think: floating thought cloud -->
  <g data-fx="cloud"><g class="bob"><use href="#star" x="790" y="255" fill="#F4C534" transform="scale(1)" class="twinkle"/></g></g>

  <!-- Wave: motion lines next to the mitt -->
  <g data-fx="wave" fill="none" stroke="#3B2314" stroke-width="6" stroke-linecap="round">
    <path class="flick a" d="M110 470 q-14 30 0 60"/><path class="flick b" d="M88 452 q-22 46 0 96"/>
    <path class="flick a" d="M262 400 q26 -6 40 14"/>
  </g>

  <!-- Listen: incoming sound waves -->
  <g data-fx="sound" fill="none" stroke="#E8432C" stroke-width="8" stroke-linecap="round">
    <path class="ring r1" d="M860 420 q30 60 0 120"/><path class="ring r2" d="M900 390 q46 90 0 180"/><path class="ring r3" d="M940 360 q62 120 0 240"/>
  </g>

  <!-- Talk: speech bubble with dots -->
  <g data-fx="bubble" class="pop">
    <path d="M760 210 h170 a34 34 0 0 1 34 34 v52 a34 34 0 0 1 -34 34 h-110 l-40 34 l6 -34 h-26 a34 34 0 0 1 -34 -34 v-52 a34 34 0 0 1 34 -34z" fill="#FFFDF8" stroke="#3B2314" stroke-width="7" stroke-linejoin="round"/>
    <circle class="dot d1" cx="800" cy="270" r="12" fill="#3B2314"/><circle class="dot d2" cx="845" cy="270" r="12" fill="#3B2314"/><circle class="dot d3" cx="890" cy="270" r="12" fill="#3B2314"/>
  </g>

  <!-- Cool / Perfect: twinkling sparkles (over the drawn ones) -->
  <g data-fx="sparkles" fill="#FFF3B0">
    <use class="twinkle t1" href="#star" transform="translate(210 392) scale(1.1)"/>
    <use class="twinkle t2" href="#star" transform="translate(248 330) scale(.7)"/>
    <use class="twinkle t3" href="#star" transform="translate(752 322) scale(1.2)"/>
    <use class="twinkle t1" href="#star" transform="translate(786 392) scale(.8)"/>
    <use class="twinkle t2" href="#star" transform="translate(690 298) scale(.6)"/>
  </g>
  <!-- Cool: shine sweeping across the glasses -->
  <g data-fx="shine" clip-path="url(#glasses)"><rect class="sweep" x="300" y="420" width="90" height="140" fill="url(#shine)" transform="skewX(-20)"/></g>

  <!-- Perfect: check mark badge -->
  <g data-fx="check" class="pop"><circle cx="820" cy="260" r="52" fill="#3FA56B" stroke="#3B2314" stroke-width="7"/><path d="M794 262 l18 18 l34 -38" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>

  <!-- Stir / Serve: steam rising from the pot -->
  <g data-fx="steam" fill="none" stroke="#FFFDF8" stroke-width="10" stroke-linecap="round" opacity=".9">
    <path class="steam s1" d="M660 640 q-18 -30 0 -60 q18 -30 0 -60"/>
    <path class="steam s2" d="M720 630 q-18 -30 0 -60 q18 -30 0 -60"/>
    <path class="steam s3" d="M780 640 q-18 -30 0 -60 q18 -30 0 -60"/>
  </g>

  <!-- Love: rising hearts -->
  <g data-fx="hearts" fill="#E8432C" stroke="#3B2314" stroke-width="5">
    <use class="float h1" href="#heart" transform="translate(760 360) scale(1.4)"/>
    <use class="float h2" href="#heart" transform="translate(840 300) scale(1)"/>
    <use class="float h3" href="#heart" transform="translate(250 330) scale(1.1)"/>
  </g>

  <!-- Allergy alert: pulsing warning sign -->
  <g data-fx="alert" class="pop">
    <g class="pulse"><path d="M220 170 l70 124 h-140z" fill="#FFC83D" stroke="#3B2314" stroke-width="8" stroke-linejoin="round"/>
    <path d="M220 218 v40" stroke="#3B2314" stroke-width="12" stroke-linecap="round"/><circle cx="220" cy="278" r="7" fill="#3B2314"/></g>
  </g>
</svg>`

/* ── 3. Styles (encapsulated in the Shadow DOM) ─────────────────────── */
const CSS = `
:host{display:block;position:relative;aspect-ratio:1/1;width:var(--chef-size,100%);user-select:none}
.stage{position:absolute;inset:0}
/* Floor shadow: shrinks when the robot rises */
.shadow{position:absolute;left:30%;right:30%;bottom:9%;height:4%;border-radius:50%;background:rgba(0,0,0,.14);filter:blur(4px);animation:shadow 3.2s ease-in-out infinite}
/* Base layers: one <img> per distinct image; only one visible */
.body{position:absolute;inset:0;transform-origin:50% 80%}
.base{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;transform:scale(.96);
      transition:opacity .35s ease,transform .35s cubic-bezier(.34,1.56,.64,1)}
.base.on{opacity:1;transform:scale(1)}
.fx{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
[data-fx]{opacity:0;transition:opacity .3s ease}
[data-fx].on{opacity:1}
*{transform-box:fill-box;transform-origin:center}

/* Body motion per state (applied to .body) */
.m-breathe{animation:breathe 3.2s ease-in-out infinite}
.m-wave{animation:breathe 3.2s ease-in-out infinite,rock 1.1s ease-in-out infinite}
.m-tilt{animation:breathe 3.2s ease-in-out infinite,tilt 2.6s ease-in-out infinite}
.m-talk{animation:talk .5s ease-in-out infinite}
.m-bounce{animation:bounce .9s cubic-bezier(.34,1.56,.64,1) infinite}
.m-present{animation:breathe 3.2s ease-in-out infinite,present 2.4s ease-in-out infinite}
.m-stir{animation:stir 1.4s ease-in-out infinite}
.m-groove{animation:groove 1.2s ease-in-out infinite}
.m-shake{animation:shake 1.6s ease-in-out infinite}

@keyframes breathe{0%,100%{translate:0 0;scale:1}50%{translate:0 -1.4%;scale:1.012}}
@keyframes shadow{0%,100%{transform:scaleX(1);opacity:1}50%{transform:scaleX(.9);opacity:.75}}
@keyframes rock{0%,100%{rotate:-2.2deg}50%{rotate:2.2deg}}
@keyframes tilt{0%,100%{rotate:0deg}50%{rotate:3deg}}
@keyframes talk{0%,100%{scale:1 1}50%{scale:1.015 .99}}
@keyframes bounce{0%,100%{translate:0 0}40%{translate:0 -3%}}
@keyframes present{0%,100%{rotate:0deg}50%{rotate:-2deg;translate:1% 0}}
@keyframes stir{0%,100%{rotate:-1.4deg;translate:0 0}50%{rotate:1.4deg;translate:0 -.6%}}
@keyframes groove{0%,100%{rotate:-2deg;translate:0 0}50%{rotate:2deg;translate:0 -1%}}
@keyframes shake{0%,70%,100%{rotate:0}75%{rotate:-2.5deg}80%{rotate:2.5deg}85%{rotate:-2deg}90%{rotate:1.5deg}}

/* Effects */
.pulse{animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{0%,100%{scale:.85;opacity:.6}50%{scale:1.12;opacity:1}}
.rays{animation:rays 1.6s ease-in-out infinite}
@keyframes rays{0%,100%{opacity:.2}50%{opacity:1}}
.bob{animation:bob 2.4s ease-in-out infinite}
@keyframes bob{50%{translate:0 -14px}}
.twinkle{animation:twinkle 1.8s ease-in-out infinite}
.t2{animation-delay:.6s}.t3{animation-delay:1.2s}
@keyframes twinkle{0%,100%{opacity:0;scale:.4}50%{opacity:1;scale:1}}
.flick{animation:flick .55s ease-in-out infinite alternate}.flick.b{animation-delay:.2s}
@keyframes flick{from{opacity:.15;translate:6px 0}to{opacity:1;translate:-4px 0}}
.ring{animation:ring 1.5s ease-out infinite;opacity:0}.r2{animation-delay:.25s}.r3{animation-delay:.5s}
@keyframes ring{0%{opacity:0;translate:30px 0}40%{opacity:1}100%{opacity:0;translate:-20px 0}}
.dot{animation:dot 1.2s ease-in-out infinite}.d2{animation-delay:.2s}.d3{animation-delay:.4s}
@keyframes dot{0%,60%,100%{translate:0 0}30%{translate:0 -10px}}
.sweep{animation:sweep 2.6s ease-in-out infinite}
@keyframes sweep{0%,40%{translate:0 0}80%,100%{translate:520px 0}}
.steam{stroke-dasharray:140 200;animation:steam 2.2s linear infinite}.s2{animation-delay:.7s}.s3{animation-delay:1.4s}
@keyframes steam{0%{stroke-dashoffset:140;opacity:0;translate:0 10px}30%{opacity:.9}100%{stroke-dashoffset:-200;opacity:0;translate:0 -40px}}
.float{animation:float 2.6s ease-in infinite;opacity:0}.h2{animation-delay:.8s}.h3{animation-delay:1.6s}
@keyframes float{0%{opacity:0;translate:0 30px;scale:.6}20%{opacity:1}100%{opacity:0;translate:0 -120px;scale:1.1}}
.pop.on{animation:pop .45s cubic-bezier(.34,1.56,.64,1)}
@keyframes pop{from{scale:.3;opacity:0}}

@media (prefers-reduced-motion:reduce){
  .body,.shadow,.fx *{animation:none!important}
}`

/* ── 4. Component ────────────────────────────────────────────────── */
class TeniqueChef extends HTMLElement {
  static observedAttributes = ['state', 'base', 'size']

  constructor() {
    super()
    this.attachShadow({ mode: 'open' })
    this.shadowRoot.innerHTML = `<style>${CSS}</style>
      <div class="stage" part="stage">
        <div class="shadow"></div>
        <div class="body"></div>
        ${OVERLAY}
      </div>`
    this.$body = this.shadowRoot.querySelector('.body')
    this.$fx = [...this.shadowRoot.querySelectorAll('[data-fx]')]
    this.imgs = new Map() // file → <img>, created only once
  }

  get state() {
    return this.getAttribute('state') || 'idle'
  }
  set state(v) {
    this.setAttribute('state', v)
  }
  get base() {
    return this.getAttribute('base') || '/chef/'
  }
  // Setter needed by React 19, which assigns a prop as a property when the element has it
  set base(v) {
    this.setAttribute('base', v)
  }

  connectedCallback() {
    this.setAttribute('role', 'img')
    this.preload()
    this.render()
  }

  attributeChangedCallback(name) {
    if (name === 'size') this.style.setProperty('--chef-size', this.getAttribute('size'))
    if (name === 'base') {
      this.imgs.clear()
      this.$body.textContent = ''
      this.preload()
    }
    if (this.isConnected) this.render()
  }

  /* Preload every image so state changes are instant */
  preload() {
    for (const file of new Set(Object.values(STATES).map((s) => s.img))) {
      if (this.imgs.has(file)) continue
      const img = new Image()
      img.className = 'base'
      img.alt = ''
      img.decoding = 'async'
      img.draggable = false
      img.src = this.base + file
      this.$body.append(img)
      this.imgs.set(file, img)
    }
  }

  render() {
    const key = STATES[this.state] ? this.state : 'idle'
    const s = STATES[key]
    // Base image: cross-fade + subtle scale between the old and the new one
    for (const [file, img] of this.imgs) img.classList.toggle('on', file === s.img)
    // Body motion (restarts the animation on change)
    this.$body.className = 'body'
    void this.$body.offsetWidth
    this.$body.classList.add('m-' + s.motion)
    // Effect layers
    for (const g of this.$fx) g.classList.toggle('on', s.fx.includes(g.dataset.fx))
    this.setAttribute('aria-label', `Robot chef de Tenique: ${s.label}`)
    if (this._last !== key) {
      this._last = key
      this.dispatchEvent(new CustomEvent('chef-change', { detail: { state: key, ...s }, bubbles: true }))
    }
  }
}

customElements.define('tenique-chef', TeniqueChef)
