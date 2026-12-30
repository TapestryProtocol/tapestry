import { useLayoutEffect, useRef } from 'react';
import { onSkinChange, wornSkin } from '../../skins/worn';

/**
 * Decorative step bars, dashed outlines, progress fill slabs, and the single progress thread for Set up.
 * Reads which look is active through worn.js; never sets the attribute itself.
 * Lane geometry matches src/lib/threads.js without changing that shared list module.
 */

const BARS = '1';
const FINE = '2';
const NARROW = '(max-width: 860px)';
const LAYER = { position: 'absolute', top: 0, left: 0, width: 1, height: 1, overflow: 'visible', pointerEvents: 'none' };

const RUN = Object.freeze({
  [BARS]: { large: { lane: 62, x: [25.42, 41.82], sway: 3.28, width: 6.97, edge: 2.46 }, small: { lane: 50, x: [20.5, 33.62], sway: 2.05, width: 5.74, edge: 2.46 } },
  [FINE]: { large: { lane: 46, x: [14, 25], sway: 3, width: 2.25, edge: 0 }, small: { lane: 40, x: [11, 22], sway: 3, width: 2.25, edge: 0 } },
});

const n = (v) => String(Math.round(v * 100) / 100);
const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(Number(v)) ? Number(v) : 0));

function runOf(skin, small, lane) {
  const run = RUN[skin][small ? 'small' : 'large'];
  const f = lane > 0 ? lane / run.lane : 1;
  return {
    lane: lane > 0 ? lane : run.lane,
    x: run.x[0] * f,
    sway: run.sway * f,
    width: skin === BARS ? run.width * f : run.width,
    edge: run.edge * f,
  };
}

function threadGeometry(rows, last, run, lead, tail) {
  const endY = last === rows.length - 1
    ? rows[last].bottom + tail
    : (rows[last].bottom + rows[last + 1].top) / 2;
  const y = (i) => (i === 0 ? rows[0].top - lead : i === last + 1 ? endY : (rows[i - 1].bottom + rows[i].top) / 2);
  const at = (i) => run.x + (i % 2 ? run.sway : -run.sway);
  const start = (i) => `M${n(at(i))} ${n(y(i))}`;
  const piece = (i) => {
    const a = y(i);
    const b = y(i + 1);
    const m = (a + b) / 2;
    return `C${n(at(i))} ${n(m)} ${n(at(i + 1))} ${n(m)} ${n(at(i + 1))} ${n(b)}`;
  };
  return { y, at, start, piece };
}

function active(state) {
  return state === 'done' || state === 'running';
}

function drawBars({ rows, states, parts, slant, run, last, lead, tail }) {
  const g = last >= 0 ? threadGeometry(rows, last, run, lead, tail) : null;
  const behind = last >= 0 && g
    ? `<path class="t1" stroke-width="${n(run.width)}" d="${g.start(0)}${Array.from({ length: last + 1 }, (_, i) => g.piece(i)).join('')}"/>`
    : '';
  const slabs = rows.map((r, i) => {
    const s = states[i];
    if (s === 'later') {
      return `<path class="edge" d="M${n(r.left + slant + 1.5)} ${n(r.top + 1.5)}H${n(r.left + r.width - 1.5)}L${n(r.left + r.width - slant - 1.5)} ${n(r.bottom - 1.5)}H${n(r.left + 1.5)}Z"/>`;
    }
    const base = `<path class="slab ${s === 'done' ? 'black' : 'white'}" d="M${n(r.left + slant)} ${n(r.top)}H${n(r.left + r.width)}L${n(r.left + r.width - slant)} ${n(r.bottom)}H${n(r.left)}Z"/>`;
    if (s !== 'running') return base;
    const p = clamp01(parts[i]);
    const fillW = Math.min(r.width, Math.max(run.lane, slant + p * Math.max(0, r.width - slant)));
    return `${base}<path class="slab black" d="M${n(r.left + slant)} ${n(r.top)}H${n(r.left + fillW)}L${n(r.left + fillW - slant)} ${n(r.bottom)}H${n(r.left)}Z"/>`;
  }).join('');
  const front = last >= 0
    ? rows.slice(0, last + 1).map((_, i) => {
      if (!active(states[i])) return '';
      const seg = g.piece(i);
      const cut = `<path class="cut black" stroke-width="${n(run.width + 2 * run.edge)}" d="${g.start(i)}${seg}"/>`;
      const over = `<path class="t1 on-black" stroke-width="${n(run.width)}" d="M${n(g.at(i))} ${n(g.y(i) - 0.5)}V${n(g.y(i))}${seg}V${n(g.y(i + 1) + 0.5)}"/>`;
      return `${cut}${over}`;
    }).join('')
    : '';
  return `${behind}${slabs}${front}`;
}

function drawFine({ rows, states, parts, run, last }) {
  const g = last >= 0 ? threadGeometry(rows, last, run, 0, 0) : null;
  const slabs = rows.map((r, i) => {
    const s = states[i];
    const h = Math.max(0, r.bottom - r.top);
    if (s === 'done') return `<rect class="slab black" x="${n(r.left)}" y="${n(r.top)}" width="${n(r.width)}" height="${n(h)}" rx="6"/>`;
    if (s === 'running') {
      const p = clamp01(parts[i]);
      const fillW = Math.min(r.width, Math.max(run.lane, p * r.width));
      return `<rect class="slab part" x="${n(r.left)}" y="${n(r.top)}" width="${n(fillW)}" height="${n(h)}" rx="6"/>`;
    }
    if (s === 'later') {
      return `<rect class="edge" x="${n(r.left + 1)}" y="${n(r.top + 1)}" width="${n(Math.max(0, r.width - 2))}" height="${n(Math.max(0, h - 2))}" rx="7"/>`;
    }
    return '';
  }).join('');
  if (last < 0 || !g) return slabs;
  const past = `<path class="t0" stroke-width="2" d="${g.start(0)}${Array.from({ length: last + 1 }, (_, i) => g.piece(i)).join('')}"/>`;
  const mineD = rows.slice(0, last + 1).map((_, i) => (active(states[i]) ? `${i > 0 && active(states[i - 1]) ? '' : g.start(i)}${g.piece(i)}` : '')).join('');
  const mine = mineD ? `<path class="t1" stroke-width="${n(run.width)}" d="${mineD}"/>` : '';
  return `${slabs}${past}${mine}`;
}

/** Pure SVG markup builder for Set up's step bars and single thread. */
export function setupDrawing(skin, { rows, states, parts = [], slant = 0, lane = 0, small = false, lead, tail } = {}) {
  if ((skin !== BARS && skin !== FINE) || !Array.isArray(rows) || !Array.isArray(states) || rows.length === 0 || rows.length !== states.length) {
    return '';
  }
  const last = states.reduce((acc, s, i) => (active(s) ? i : acc), -1);
  const run = runOf(skin, small, lane);
  const leadPx = lead !== undefined ? lead : (small ? 8 : 14);
  const tailPx = tail !== undefined ? tail : (small ? 8 : 12);
  return skin === BARS
    ? drawBars({ rows, states, parts, slant, run, last, lead: leadPx, tail: tailPx })
    : drawFine({ rows, states, parts, run, last });
}

export default function SetupLoom({ rows, states, parts = [], small = false }) {
  const layer = useRef(null);
  const watch = useRef(null);
  const draw = useRef(() => {});

  useLayoutEffect(() => {
    const again = () => draw.current();
    const stopSkin = onSkinChange(again);
    const hasWin = typeof window !== 'undefined';
    if (hasWin) window.addEventListener('resize', again);
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(again);
    watch.current = sizes && { sizes, seen: new Set() };
    let alive = true;
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (alive) again(); });
    }
    return () => {
      alive = false;
      stopSkin();
      if (hasWin) window.removeEventListener('resize', again);
      if (sizes) sizes.disconnect();
    };
  }, []);

  useLayoutEffect(() => {
    draw.current = () => {
      const svg = layer.current;
      const box = svg && svg.parentElement;
      if (!box) return;
      const skin = wornSkin();
      const from = skin ? svg.getBoundingClientRect() : null;
      const px = (name) => (skin && typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(svg).getPropertyValue(name)) || 0 : 0);
      const boxes = !skin ? [] : [...box.querySelectorAll(rows)].map((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top - from.top, bottom: r.bottom - from.top, left: r.left - from.left, width: r.width };
      });
      const narrow = !!skin && typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(NARROW).matches;
      svg.innerHTML = setupDrawing(skin, {
        rows: boxes,
        states,
        parts,
        slant: px('--tp-slant'),
        lane: px('--tp-lane'),
        small: small || narrow,
      });
    };
    const box = layer.current && layer.current.parentElement;
    if (box && watch.current) {
      const { sizes, seen } = watch.current;
      const now = new Set([box, ...box.querySelectorAll(rows)]);
      for (const el of seen) if (!now.has(el)) sizes.unobserve(el);
      for (const el of now) if (!seen.has(el)) sizes.observe(el);
      watch.current.seen = now;
    }
    draw.current();
  });

  return <svg ref={layer} className="explorer-setup-loom" style={LAYER} aria-hidden="true" focusable="false" />;
}
