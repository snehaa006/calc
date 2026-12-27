import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, Platform, View as Box } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Item, Mark, Size, View, draw, fromX, fromY, gridStep, marks, toX, toY } from '../engine/graph';
import { formatNumber } from '../engine/format';
import { useTheme } from '../theme/theme';

type Curve = { id: string; color: string; hidden?: boolean };
type Props = { items: Item[]; curves: Curve[]; active: number; view: View; busy: boolean; onView: (v: View) => void; onTap: () => void };
type Probe = { curve: number; x: number; y: number; label: string } | null;

const say: Record<Mark['kind'], string> = { zero: 'Crosses zero', start: 'Crosses the y-axis', peak: 'Highest point nearby', valley: 'Lowest point nearby', cross: 'Curves meet' };

export function GraphCanvas({ items, curves, active, view, busy, onView, onTap }: Props) {
  const t = useTheme();
  const [size, setSize] = useState<Size>({ w: 0, h: 0 });
  const [moving, setMoving] = useState(false);
  const [probe, setProbe] = useState<Probe>(null);
  const box = useRef<React.ComponentRef<typeof Box>>(null);
  const live = useRef({ view, size, items, curves, onView });
  useEffect(() => { live.current = { view, size, items, curves, onView }; });
  useEffect(() => { setProbe(null); }, [items]);
  const coarse = moving || busy;

  const drawn = useMemo(() => (size.w ? items.map((it, i) => (curves[i]?.hidden ? null : draw(it.plot, view, size, coarse))) : []), [items, curves, view, size, coarse]);
  const focus = items[active]?.plot.kind === 'y' && !curves[active]?.hidden ? active : items.findIndex((it, i) => it.plot.kind === 'y' && !curves[i]?.hidden);
  const spots = useMemo(() => (coarse || !size.w || focus < 0 ? [] : marks(items[focus].plot, items.filter((_, i) => i !== focus && !curves[i]?.hidden).map((i) => i.plot), view, size)), [items, curves, focus, view, size, coarse]);

  /* ---------- Touch: drag to move, pinch to zoom, tap or slide along a curve to read it ---------- */
  const g = useRef<{ x: number; y: number; ox: number; oy: number; view: View; dist: number; mid: [number, number]; moved: boolean; trace: number } | null>(null);
  const touches = (e: GestureResponderEvent) => {
    const list = e.nativeEvent.touches?.length ? e.nativeEvent.touches : [e.nativeEvent];
    return [...list].map((q) => [q.pageX, q.pageY] as [number, number]);
  };
  const begin = (e: GestureResponderEvent, keep?: { moved: boolean; ox: number; oy: number }) => {
    const pts = touches(e);
    const ox = keep?.ox ?? e.nativeEvent.pageX - e.nativeEvent.locationX, oy = keep?.oy ?? e.nativeEvent.pageY - e.nativeEvent.locationY;
    const two = pts.length > 1;
    g.current = {
      x: pts[0][0], y: pts[0][1], ox, oy, view: live.current.view, moved: keep?.moved ?? false, trace: -1,
      dist: two ? Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) : 0, mid: two ? [(pts[0][0] + pts[1][0]) / 2 - ox, (pts[0][1] + pts[1][1]) / 2 - oy] : [0, 0],
    };
    if (!two && !keep) { const near = nearest(pts[0][0] - ox, pts[0][1] - oy, 22); if (near && probe?.curve === near.curve) g.current.trace = near.curve; }
  };
  const nearest = (px: number, py: number, reach: number): Probe => {
    const s = live.current;
    const spot = spots.map((m) => ({ m, d: Math.hypot(toX(m.x, s.view, s.size) - px, toY(m.y, s.view, s.size) - py) })).sort((a, b) => a.d - b.d)[0];
    if (spot && spot.d < 24) return { curve: focus, x: spot.m.x, y: spot.m.y, label: say[spot.m.kind] };
    let best: Probe = null, gap = reach;
    s.items.forEach((it, i) => {
      if (s.curves[i]?.hidden) return;
      const p = it.plot;
      if (p.kind === 'y') { const x = fromX(px, s.view, s.size), y = p.f({ x }); const d = Math.abs(toY(y, s.view, s.size) - py); if (d < gap) { gap = d; best = { curve: i, x, y, label: '' }; } }
      if (p.kind === 'point') { const d = Math.hypot(toX(p.x, s.view, s.size) - px, toY(p.y, s.view, s.size) - py); if (d < gap) { gap = d; best = { curve: i, x: p.x, y: p.y, label: '' }; } }
    });
    return best;
  };
  const frame = useRef(0);
  const push = (v: View) => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => live.current.onView(v)); };
  const zoomAt = (v: View, px: number, py: number, k: number): View => {
    const s = live.current.size, scale = Math.max(1e-4, Math.min(1e7, v.scale * k));
    const x = fromX(px, v, s), y = fromY(py, v, s);
    return { scale, cx: x - (px - s.w / 2) / scale, cy: y + (py - s.h / 2) / scale };
  };
  const move = (e: GestureResponderEvent) => {
    const s = g.current;
    if (!s) return;
    const pts = touches(e);
    if ((pts.length > 1) !== s.dist > 0) { begin(e, { moved: true, ox: s.ox, oy: s.oy }); return; }
    if (pts.length > 1) {
      setMoving(true); s.moved = true;
      const mid: [number, number] = [(pts[0][0] + pts[1][0]) / 2 - s.ox, (pts[0][1] + pts[1][1]) / 2 - s.oy];
      const z = zoomAt(s.view, s.mid[0], s.mid[1], Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]) / s.dist);
      push({ ...z, cx: z.cx - (mid[0] - s.mid[0]) / z.scale, cy: z.cy + (mid[1] - s.mid[1]) / z.scale });
      return;
    }
    const dx = pts[0][0] - s.x, dy = pts[0][1] - s.y;
    if (!s.moved && Math.hypot(dx, dy) < 5) return;
    s.moved = true;
    if (s.trace >= 0) {
      const p = live.current.items[s.trace]?.plot;
      if (p?.kind === 'y') {
        const px = pts[0][0] - s.ox, spot = spots.find((m) => Math.abs(toX(m.x, live.current.view, live.current.size) - px) < 6);
        const x = spot ? spot.x : fromX(px, live.current.view, live.current.size);
        setProbe({ curve: s.trace, x, y: spot ? spot.y : p.f({ x }), label: spot ? say[spot.kind] : '' });
      }
      return;
    }
    setMoving(true);
    push({ ...s.view, cx: s.view.cx - dx / s.view.scale, cy: s.view.cy + dy / s.view.scale });
  };
  const finish = () => {
    const s = g.current;
    g.current = null;
    setMoving(false);
    if (s && !s.moved) { setProbe(nearest(s.x - s.ox, s.y - s.oy, 26)); onTap(); }
  };

  // Mouse wheel zoom, for the browser preview.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = box.current as unknown as HTMLElement | null;
    let rest: ReturnType<typeof setTimeout>;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el!.getBoundingClientRect();
      setMoving(true); clearTimeout(rest); rest = setTimeout(() => setMoving(false), 160);
      live.current.onView(zoomAt(live.current.view, e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY / 400)));
    };
    el?.addEventListener('wheel', wheel, { passive: false });
    return () => { el?.removeEventListener('wheel', wheel); clearTimeout(rest); };
  }, []);

  const { major, minor } = gridStep(view.scale);
  const grid = useMemo(() => {
    if (!size.w) return null;
    const lines = (step: number) => {
      let d = '';
      for (let k = Math.ceil(fromX(0, view, size) / step); k * step <= fromX(size.w, view, size); k++) d += `M${toX(k * step, view, size).toFixed(1)} 0V${size.h}`;
      for (let k = Math.ceil(fromY(size.h, view, size) / step); k * step <= fromY(0, view, size); k++) d += `M0 ${toY(k * step, view, size).toFixed(1)}H${size.w}`;
      return d;
    };
    return { minor: lines(minor), major: lines(major) };
  }, [view, size, major, minor]);
  const ox = toX(0, view, size), oy = toY(0, view, size);
  const text = (k: number) => formatNumber(Number((k * major).toPrecision(12)), 6);
  const ticks = (from: number, to: number) => { const out: number[] = []; for (let k = Math.ceil(from / major); k * major <= to; k++) if (k) out.push(k); return out; };
  const labelX = Math.max(4, Math.min(size.w - 30, ox + 5)), labelY = Math.max(13, Math.min(size.h - 6, oy + 14));

  return (
    <Box ref={box} testID="graph" accessibilityLabel="Graph" onLayout={(e) => setSize({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
      style={{ flex: 1, backgroundColor: t.paper, overflow: 'hidden', ...(Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as object) : null) }}
      onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => begin(e)} onResponderMove={move} onResponderRelease={finish} onResponderTerminate={finish}>
      {size.w > 0 && grid && (
        <Svg width={size.w} height={size.h} pointerEvents="none">
          <Path d={grid.minor} stroke={t.grid} strokeWidth={1} />
          <Path d={grid.major} stroke={t.gridStrong} strokeWidth={1} />
          <Line x1={0} x2={size.w} y1={oy} y2={oy} stroke={t.axis} strokeWidth={1.4} />
          <Line y1={0} y2={size.h} x1={ox} x2={ox} stroke={t.axis} strokeWidth={1.4} />
          {drawn.map((d, i) => d?.fill ? <Path key={`f${i}`} d={d.fill} fill={curves[i].color} fillOpacity={0.16} /> : null)}
          {drawn.map((d, i) => d ? <Path key={i} d={d.line} stroke={curves[i].color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={d.dashed ? '7 6' : undefined} /> : null)}
          {ticks(fromX(0, view, size), fromX(size.w, view, size)).map((k) => <Halo key={`x${k}`} x={toX(k * major, view, size)} y={labelY} anchor="middle" s={text(k)} />)}
          {ticks(fromY(size.h, view, size), fromY(0, view, size)).map((k) => <Halo key={`y${k}`} x={labelX} y={toY(k * major, view, size) + 4} anchor="start" s={text(k)} />)}
          {items.map((it, i) => it.plot.kind === 'point' && !curves[i].hidden ? <Circle key={`p${i}`} cx={toX(it.plot.x, view, size)} cy={toY(it.plot.y, view, size)} r={5.5} fill={curves[i].color} stroke={t.paper} strokeWidth={2} /> : null)}
          {spots.map((m, i) => <Circle key={`m${i}`} cx={toX(m.x, view, size)} cy={toY(m.y, view, size)} r={4} fill={t.paper} stroke={t.axis} strokeWidth={2} />)}
          {probe && <Bubble probe={probe} view={view} size={size} color={curves[probe.curve]?.color ?? t.ink} />}
        </Svg>
      )}
    </Box>
  );
}

function Halo({ x, y, s, anchor }: { x: number; y: number; s: string; anchor: 'start' | 'middle' }) {
  const t = useTheme();
  const p = { x, y, fontSize: 12, fontFamily: t.font.regular, textAnchor: anchor };
  return <G><SvgText {...p} stroke={t.paper} strokeWidth={4} strokeLinejoin="round" fill={t.paper}>{s}</SvgText><SvgText {...p} fill={t.dim}>{s}</SvgText></G>;
}

function Bubble({ probe, view, size, color }: { probe: NonNullable<Probe>; view: View; size: Size; color: string }) {
  const t = useTheme();
  const px = toX(probe.x, view, size), py = toY(probe.y, view, size);
  const digits = Math.max(3, Math.ceil(Math.log10(view.scale)) + 2);
  const short = (v: number) => formatNumber(probe.label ? Number(v.toFixed(6)) : Number(v.toFixed(Math.min(8, digits - 1))), 9);
  const s = `(${short(probe.x)}, ${short(probe.y)})`;
  const w = Math.max(s.length * 8.2, probe.label.length * 6.6) + 20, h = probe.label ? 44 : 28;
  const x = Math.max(4, Math.min(size.w - w - 4, px - w / 2)), y = py - h - 14 < 4 ? py + 14 : py - h - 14;
  return (
    <G>
      <Circle cx={px} cy={py} r={6.5} fill={color} stroke={t.paper} strokeWidth={2.5} />
      <Rect x={x} y={y} width={w} height={h} rx={8} fill={t.ink} />
      <SvgText testID="probe" x={x + w / 2} y={y + 19} textAnchor="middle" fontSize={15} fontFamily={t.font.medium} fill={t.paper}>{s}</SvgText>
      {probe.label ? <SvgText x={x + w / 2} y={y + 36} textAnchor="middle" fontSize={12} fontFamily={t.font.regular} fill={t.paper}>{probe.label}</SvgText> : null}
    </G>
  );
}
