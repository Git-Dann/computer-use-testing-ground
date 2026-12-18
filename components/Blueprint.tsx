'use client';
import React, { useState } from 'react';
import type { Model } from '@/lib/data/catalog';
import { BRANDS } from '@/lib/data/catalog';

export interface BlueprintProps {
  model: Model;
  view?: 'plan' | 'nearside' | 'offside' | 'front' | 'rear';
  selectedArea?: string | null;          // one of AREAS from lib/data/parts
  onSelectArea?: (area: string) => void; // called when a hotspot is clicked
  compact?: boolean;                     // thumbnail mode (no labels, no interactivity)
}

type Hot = { area: string; label: string; shape: { x: number; y: number; w: number; h: number } | { pts: string } | { cx: number; cy: number; r: number } };

const BG = '#123a63';
const GRID = 'rgba(255,255,255,0.08)';
const LINE = '#e8f1fb';
const HL = 'rgba(242,165,65,0.45)';
const HOVER = 'rgba(143,184,222,0.35)';

/** Original, generated technical drawing of a fictional caravan/motorhome. */
export default function Blueprint({ model, view = 'plan', selectedArea, onSelectArea, compact }: BlueprintProps) {
  const [hover, setHover] = useState<string | null>(null);
  const isMotorhome = BRANDS.find(b => b.id === model.brand)?.type === 'Motorhome';
  const W = 900, H = view === 'plan' || view === 'nearside' || view === 'offside' ? 380 : 420;
  const lenMm = Math.round(model.length * 1000);
  // horizontal scale: body spans up to 680px
  const bodyW = Math.min(680, 340 + model.length * 45);
  const x0 = (W - bodyW) / 2 + (isMotorhome ? 30 : 30);
  const interactive = !compact && !!onSelectArea;

  const hots: Hot[] = [];
  const drawing: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];
  const t = (x: number, y: number, s: string, size = 12, anchor: 'start' | 'middle' | 'end' = 'middle') =>
    !compact && labels.push(<text key={`l${labels.length}`} x={x} y={y} fill={LINE} fontSize={size} textAnchor={anchor} fontFamily="monospace">{s}</text>);

  if (view === 'plan') {
    const y0 = 90, bh = 180;
    // A-frame or cab
    if (isMotorhome) {
      drawing.push(<path key="cab" d={`M${x0} ${y0 + 10} L${x0 - 80} ${y0 + 30} L${x0 - 80} ${y0 + bh - 30} L${x0} ${y0 + bh - 10}`} fill="none" stroke={LINE} strokeWidth={2} />);
      t(x0 - 40, y0 + bh / 2, 'CAB', 11);
      hots.push({ area: 'Chassis & Running Gear', label: 'Cab & base vehicle', shape: { pts: `${x0},${y0 + 10} ${x0 - 80},${y0 + 30} ${x0 - 80},${y0 + bh - 30} ${x0},${y0 + bh - 10}` } });
    } else {
      drawing.push(<path key="af" d={`M${x0} ${y0 + 40} L${x0 - 90} ${y0 + bh / 2} L${x0} ${y0 + bh - 40}`} fill="none" stroke={LINE} strokeWidth={2} />);
      drawing.push(<circle key="hitch" cx={x0 - 95} cy={y0 + bh / 2} r={6} fill="none" stroke={LINE} strokeWidth={2} />);
      hots.push({ area: 'Chassis & Running Gear', label: 'A-frame & hitch', shape: { pts: `${x0},${y0 + 40} ${x0 - 102},${y0 + bh / 2} ${x0},${y0 + bh - 40}` } });
    }
    drawing.push(<rect key="body" x={x0} y={y0} width={bodyW} height={bh} rx={14} fill="none" stroke={LINE} strokeWidth={2.5} />);
    // zones depend on layout
    const z = (frac: number) => x0 + bodyW * frac;
    const front = { a: 0, b: 0.28 }; // lounge at front
    const layout = model.layout;
    const zones: { name: string; a: number; b: number; area: string; top?: boolean; bottom?: boolean }[] = [
      { name: 'FRONT LOUNGE', a: 0.03, b: 0.28, area: 'Soft Furnishings' },
      { name: 'KITCHEN', a: 0.30, b: 0.52, area: 'Appliances', top: true },
      { name: 'DINETTE', a: 0.30, b: 0.52, area: 'Furniture', bottom: true },
    ];
    if (layout === 'EB' || layout === 'IS' || layout === 'FB') {
      zones.push({ name: 'WASHROOM', a: 0.54, b: 0.70, area: 'Plumbing', top: true });
      zones.push({ name: 'WARDROBE', a: 0.54, b: 0.70, area: 'Furniture', bottom: true });
      zones.push({ name: layout === 'FB' ? 'FIXED BED' : layout === 'IS' ? 'ISLAND BED' : 'END BEDROOM', a: 0.72, b: 0.97, area: 'Soft Furnishings' });
    } else if (layout === 'TD') {
      zones.push({ name: 'TWIN DINETTE', a: 0.54, b: 0.80, area: 'Soft Furnishings' });
      zones.push({ name: 'WASHROOM', a: 0.82, b: 0.97, area: 'Plumbing' });
    } else {
      zones.push({ name: 'SIDE DINETTE', a: 0.54, b: 0.75, area: 'Furniture' });
      zones.push({ name: 'END WASHROOM', a: 0.77, b: 0.97, area: 'Plumbing' });
    }
    void front;
    zones.forEach((zn, i) => {
      const zy = zn.top ? y0 + 8 : zn.bottom ? y0 + bh / 2 + 2 : y0 + 8;
      const zh = zn.top || zn.bottom ? bh / 2 - 10 : bh - 16;
      drawing.push(<rect key={`z${i}`} x={z(zn.a)} y={zy} width={z(zn.b) - z(zn.a)} height={zh} fill="none" stroke={LINE} strokeDasharray="5 3" strokeWidth={1.2} />);
      t((z(zn.a) + z(zn.b)) / 2, zy + zh / 2 + 4, zn.name, 10);
      hots.push({ area: zn.area, label: zn.name.toLowerCase(), shape: { x: z(zn.a), y: zy, w: z(zn.b) - z(zn.a), h: zh } });
    });
    // gas locker / front locker
    if (!isMotorhome) {
      drawing.push(<rect key="gas" x={x0 + 4} y={y0 + bh / 2 - 22} width={18} height={44} fill="none" stroke={LINE} strokeWidth={1.5} />);
      hots.push({ area: 'Gas', label: 'Gas locker', shape: { x: x0 + 2, y: y0 + bh / 2 - 24, w: 22, h: 48 } });
    } else {
      drawing.push(<rect key="gas" x={z(0.6)} y={y0 + bh - 16} width={40} height={14} fill="none" stroke={LINE} strokeWidth={1.5} />);
      hots.push({ area: 'Gas', label: 'Gas locker (offside)', shape: { x: z(0.6) - 2, y: y0 + bh - 18, w: 44, h: 18 } });
    }
    // control panel near door
    drawing.push(<rect key="cp" x={z(0.45)} y={y0 + bh - 8} width={20} height={6} fill={LINE} />);
    hots.push({ area: 'Electrical', label: 'Control panel & harness', shape: { x: z(0.43), y: y0 + bh - 14, w: 34, h: 14 } });
    // entrance door (nearside = bottom in plan)
    drawing.push(<path key="door" d={`M${z(0.36)} ${y0 + bh} A 30 30 0 0 0 ${z(0.36) + 30} ${y0 + bh - 30}`} fill="none" stroke={LINE} strokeWidth={1.2} />);
    hots.push({ area: 'Doors & Windows', label: 'Entrance door', shape: { x: z(0.35), y: y0 + bh - 32, w: 36, h: 34 } });
    // axles
    const axles = model.length > 7.3 ? [0.55, 0.63] : [0.58];
    axles.forEach((a, i) => {
      drawing.push(<line key={`ax${i}`} x1={z(a)} y1={y0 - 14} x2={z(a)} y2={y0 + bh + 14} stroke={LINE} strokeDasharray="2 4" />);
      drawing.push(<rect key={`wa${i}`} x={z(a) - 22} y={y0 - 20} width={44} height={12} fill="none" stroke={LINE} />);
      drawing.push(<rect key={`wb${i}`} x={z(a) - 22} y={y0 + bh + 8} width={44} height={12} fill="none" stroke={LINE} />);
    });
    hots.push({ area: 'Chassis & Running Gear', label: 'Axle & wheels', shape: { x: z(axles[0]) - 24, y: y0 + bh + 6, w: 48 + (axles.length - 1) * bodyW * 0.08, h: 16 } });
    // rooflight
    drawing.push(<rect key="rl" x={z(0.12)} y={y0 + bh / 2 - 18} width={36} height={36} fill="none" stroke={LINE} strokeDasharray="3 2" />);
    hots.push({ area: 'Body & Panels', label: 'Roof & panels', shape: { x: x0, y: y0 - 6, w: bodyW, h: 8 } });
    // dimension line
    drawing.push(<g key="dim" stroke={LINE} strokeWidth={1}><line x1={x0} y1={y0 + bh + 45} x2={x0 + bodyW} y2={y0 + bh + 45} /><line x1={x0} y1={y0 + bh + 38} x2={x0} y2={y0 + bh + 52} /><line x1={x0 + bodyW} y1={y0 + bh + 38} x2={x0 + bodyW} y2={y0 + bh + 52} /></g>);
    t(x0 + bodyW / 2, y0 + bh + 62, `${lenMm} mm BODY LENGTH`, 11);
    drawing.push(<g key="dim2" stroke={LINE} strokeWidth={1}><line x1={x0 + bodyW + 25} y1={y0} x2={x0 + bodyW + 25} y2={y0 + bh} /></g>);
    t(x0 + bodyW + 32, y0 + bh / 2, '2280 mm', 10, 'start');
  } else if (view === 'nearside' || view === 'offside') {
    const flip = view === 'offside';
    const gy = 300, bodyTop = 70, bodyBot = 260;
    const X = (f: number) => (flip ? x0 + bodyW * (1 - f) : x0 + bodyW * f);
    const bx = x0, ex = x0 + bodyW;
    drawing.push(<line key="ground" x1={20} y1={gy} x2={W - 20} y2={gy} stroke={LINE} strokeDasharray="8 6" />);
    drawing.push(<path key="body" d={`M${bx + 20} ${bodyBot} L${bx} ${bodyTop + 40} Q${bx + 4} ${bodyTop} ${bx + 50} ${bodyTop} L${ex - 20} ${bodyTop} Q${ex} ${bodyTop} ${ex} ${bodyTop + 20} L${ex} ${bodyBot} Z`} fill="none" stroke={LINE} strokeWidth={2.5} />);
    hots.push({ area: 'Body & Panels', label: `${view} panel`, shape: { x: bx + 4, y: bodyTop + 4, w: bodyW - 8, h: 26 } });
    // skirt
    drawing.push(<line key="skirt" x1={bx + 20} y1={bodyBot - 18} x2={ex} y2={bodyBot - 18} stroke={LINE} />);
    // windows
    [[0.08, 0.22], [0.48, 0.6], [0.78, 0.92]].forEach(([a, b], i) => {
      const xa = Math.min(X(a), X(b)), xb = Math.max(X(a), X(b));
      drawing.push(<rect key={`w${i}`} x={xa} y={bodyTop + 40} width={xb - xa} height={50} rx={8} fill="none" stroke={LINE} strokeWidth={1.5} />);
      hots.push({ area: 'Doors & Windows', label: `window ${i + 1}`, shape: { x: xa, y: bodyTop + 40, w: xb - xa, h: 50 } });
    });
    // door (nearside only)
    if (!flip) {
      drawing.push(<rect key="door" x={X(0.32)} y={bodyTop + 36} width={bodyW * 0.1} height={bodyBot - bodyTop - 40} rx={4} fill="none" stroke={LINE} strokeWidth={1.8} />);
      hots.push({ area: 'Doors & Windows', label: 'Entrance door', shape: { x: X(0.32), y: bodyTop + 36, w: bodyW * 0.1, h: bodyBot - bodyTop - 40 } });
      drawing.push(<circle key="awl" cx={X(0.37)} cy={bodyTop + 26} r={5} fill="none" stroke={LINE} />);
      hots.push({ area: 'Electrical', label: 'Awning light & 230V hook-up', shape: { cx: X(0.37), cy: bodyTop + 26, r: 10 } });
    } else {
      drawing.push(<rect key="lk" x={X(0.3)} y={bodyBot - 70} width={50} height={40} fill="none" stroke={LINE} />);
      hots.push({ area: 'Gas', label: 'Gas/services locker door', shape: { x: X(0.3), y: bodyBot - 70, w: 50, h: 40 } });
      drawing.push(<circle key="fill" cx={X(0.7)} cy={bodyBot - 50} r={8} fill="none" stroke={LINE} />);
      hots.push({ area: 'Plumbing', label: 'Water filler', shape: { cx: X(0.7), cy: bodyBot - 50, r: 12 } });
    }
    // graphics swoosh
    drawing.push(<path key="gfx" d={`M${X(0.05)} ${bodyBot - 40} Q ${X(0.5)} ${bodyBot - 75} ${X(0.95)} ${bodyBot - 30}`} fill="none" stroke={LINE} strokeDasharray="10 4" />);
    hots.push({ area: 'Graphics & Decals', label: 'Side decals', shape: { x: Math.min(X(0.05), X(0.95)), y: bodyBot - 70, w: bodyW * 0.9, h: 14 } });
    // wheels
    const axles = model.length > 7.3 ? [0.55, 0.63] : [0.58];
    axles.forEach((a, i) => {
      drawing.push(<circle key={`wh${i}`} cx={X(a)} cy={gy - 30} r={30} fill={BG} stroke={LINE} strokeWidth={2} />);
      drawing.push(<circle key={`wh2${i}`} cx={X(a)} cy={gy - 30} r={12} fill="none" stroke={LINE} />);
      hots.push({ area: 'Chassis & Running Gear', label: `wheel ${i + 1}`, shape: { cx: X(a), cy: gy - 30, r: 32 } });
    });
    // A-frame / cab
    const fx = flip ? ex : bx;
    const dir = flip ? 1 : -1;
    if (isMotorhome) {
      drawing.push(<path key="cab" d={`M${fx} ${bodyTop + 40} L${fx + dir * 70} ${bodyTop + 90} L${fx + dir * 90} ${bodyBot - 30} L${fx + dir * 90} ${bodyBot} L${fx} ${bodyBot}`} fill="none" stroke={LINE} strokeWidth={2} />);
      drawing.push(<circle key="fw" cx={fx + dir * 55} cy={gy - 30} r={30} fill={BG} stroke={LINE} strokeWidth={2} />);
      hots.push({ area: 'Chassis & Running Gear', label: 'Cab & front axle', shape: { cx: fx + dir * 55, cy: gy - 30, r: 32 } });
    } else {
      drawing.push(<path key="af" d={`M${fx + 20 * (flip ? 0 : 1)} ${bodyBot - 6} L${fx + dir * 100} ${bodyBot + 6}`} stroke={LINE} strokeWidth={3} />);
      drawing.push(<line key="jw" x1={fx + dir * 70} y1={bodyBot} x2={fx + dir * 70} y2={gy - 6} stroke={LINE} strokeWidth={2} />);
      drawing.push(<circle key="jw2" cx={fx + dir * 70} cy={gy - 6} r={6} fill="none" stroke={LINE} />);
      hots.push({ area: 'Chassis & Running Gear', label: 'Jockey wheel & hitch', shape: { x: Math.min(fx, fx + dir * 110), y: bodyBot - 14, w: 110, h: gy - bodyBot + 14 } });
      drawing.push(<rect key="gas" x={flip ? fx - 1 : fx - 1} y={bodyBot - 60} width={2} height={40} fill={LINE} />);
    }
    // corner steadies
    [0.04, 0.96].forEach((a, i) => drawing.push(<line key={`cs${i}`} x1={X(a)} y1={bodyBot} x2={X(a)} y2={gy - 4} stroke={LINE} strokeDasharray="3 3" />));
    hots.push({ area: 'Chassis & Running Gear', label: 'Corner steadies', shape: { x: Math.min(X(0.96), X(0.04)) - 8 + (flip ? 0 : bodyW * 0.92), y: bodyBot, w: 16, h: gy - bodyBot } });
    drawing.push(<g key="dim" stroke={LINE} strokeWidth={1}><line x1={bx} y1={gy + 30} x2={ex} y2={gy + 30} /><line x1={bx} y1={gy + 22} x2={bx} y2={gy + 38} /><line x1={ex} y1={gy + 22} x2={ex} y2={gy + 38} /></g>);
    t((bx + ex) / 2, gy + 50, `${lenMm} mm`, 11);
    t(ex + 30, (bodyTop + gy) / 2, '2620 mm', 10, 'start');
  } else {
    // front / rear elevation
    const cx = W / 2, bw = 320, top = 60, bot = 320, gy = 370;
    drawing.push(<line key="ground" x1={40} y1={gy} x2={W - 40} y2={gy} stroke={LINE} strokeDasharray="8 6" />);
    drawing.push(<path key="body" d={`M${cx - bw / 2} ${bot} L${cx - bw / 2} ${top + 30} Q${cx} ${top - 10} ${cx + bw / 2} ${top + 30} L${cx + bw / 2} ${bot} Z`} fill="none" stroke={LINE} strokeWidth={2.5} />);
    hots.push({ area: 'Body & Panels', label: `${view} panel`, shape: { x: cx - bw / 2 + 4, y: top + 20, w: bw - 8, h: 30 } });
    const win = view === 'front' ? { y: top + 60, h: 80 } : { y: top + 70, h: 60 };
    drawing.push(<rect key="win" x={cx - 110} y={win.y} width={220} height={win.h} rx={14} fill="none" stroke={LINE} strokeWidth={1.8} />);
    hots.push({ area: 'Doors & Windows', label: `${view} window`, shape: { x: cx - 110, y: win.y, w: 220, h: win.h } });
    [-1, 1].forEach(s => {
      drawing.push(<rect key={`lamp${s}`} x={cx + s * (bw / 2 - 30) - 12} y={bot - 70} width={24} height={40} rx={4} fill="none" stroke={LINE} />);
    });
    hots.push({ area: 'Electrical', label: `${view} lamp clusters`, shape: { x: cx - bw / 2 + 6, y: bot - 74, w: 40, h: 48 } });
    hots.push({ area: 'Electrical', label: `${view} lamp clusters`, shape: { x: cx + bw / 2 - 46, y: bot - 74, w: 40, h: 48 } });
    if (view === 'front' && !isMotorhome) {
      drawing.push(<rect key="gas" x={cx - 80} y={bot - 70} width={160} height={50} fill="none" stroke={LINE} strokeWidth={1.5} />);
      t(cx, bot - 40, 'GAS LOCKER', 10);
      hots.push({ area: 'Gas', label: 'Gas locker lid', shape: { x: cx - 80, y: bot - 70, w: 160, h: 50 } });
      drawing.push(<path key="af" d={`M${cx - 70} ${bot} L${cx} ${bot + 30} L${cx + 70} ${bot}`} fill="none" stroke={LINE} strokeWidth={2} />);
      hots.push({ area: 'Chassis & Running Gear', label: 'A-frame', shape: { pts: `${cx - 74},${bot} ${cx},${bot + 36} ${cx + 74},${bot}` } });
    } else if (view === 'rear') {
      drawing.push(<rect key="badge" x={cx - 60} y={bot - 60} width={120} height={20} fill="none" stroke={LINE} />);
      t(cx, bot - 46, model.range, 10);
      hots.push({ area: 'Graphics & Decals', label: 'Rear model decal', shape: { x: cx - 60, y: bot - 60, w: 120, h: 20 } });
      drawing.push(<rect key="bump" x={cx - bw / 2} y={bot - 12} width={bw} height={12} fill="none" stroke={LINE} />);
    } else {
      t(cx, bot - 40, 'CAB', 11);
    }
    [-1, 1].forEach(s => drawing.push(<rect key={`wheel${s}`} x={cx + s * (bw / 2 - 40) - 15} y={bot} width={30} height={gy - bot} rx={6} fill={BG} stroke={LINE} strokeWidth={2} />));
    hots.push({ area: 'Chassis & Running Gear', label: 'wheels', shape: { x: cx - bw / 2 + 20, y: bot, w: bw - 40, h: gy - bot } });
    drawing.push(<g key="dim" stroke={LINE} strokeWidth={1}><line x1={cx - bw / 2} y1={gy + 22} x2={cx + bw / 2} y2={gy + 22} /></g>);
    t(cx, gy + 40, '2280 mm WIDTH', 11);
  }

  const renderShape = (h: Hot, props: React.SVGProps<SVGElement>) => {
    const s = h.shape as any;
    if ('pts' in s) return <polygon points={s.pts} {...(props as any)} />;
    if ('r' in s) return <circle cx={s.cx} cy={s.cy} r={s.r} {...(props as any)} />;
    return <rect x={s.x} y={s.y} width={s.w} height={s.h} {...(props as any)} />;
  };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={`${view} blueprint of ${model.name} ${model.year}`} style={{ display: 'block', background: BG, borderRadius: compact ? 4 : 6 }} data-testid={compact ? 'blueprint-thumb' : 'blueprint'}>
      <defs>
        <pattern id={`g-${compact ? 'c' : 'f'}`} width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke={GRID} strokeWidth="1" /></pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#g-${compact ? 'c' : 'f'})`} />
      {drawing}
      {labels}
      {!compact && (
        <g fontFamily="monospace" fill={LINE}>
          <rect x={W - 250} y={H - 56} width={240} height={46} fill="none" stroke={LINE} />
          <text x={W - 242} y={H - 38} fontSize={11}>{model.name} · {model.year}</text>
          <text x={W - 242} y={H - 20} fontSize={10}>VIEW: {view.toUpperCase()} · BERTHS {model.berths} · DWG WM-{model.year}-{model.layout}</text>
        </g>
      )}
      {!compact && hots.map((h, i) => {
        const sel = selectedArea === h.area;
        const hv = hover === h.area;
        const fill = sel ? HL : hv ? HOVER : 'transparent';
        return (
          <g key={`h${i}`}>
            {renderShape(h, {
              fill, stroke: sel ? '#f2a541' : hv ? LINE : 'transparent', strokeWidth: 2,
              style: { cursor: interactive ? 'pointer' : 'default', outline: 'none' },
              tabIndex: interactive ? 0 : undefined,
              role: interactive ? 'button' : undefined,
              'aria-label': interactive ? `${h.area}: ${h.label}` : undefined,
              'aria-pressed': interactive ? sel : undefined,
              'data-area': h.area,
              onMouseEnter: () => setHover(h.area), onMouseLeave: () => setHover(null),
              onFocus: () => setHover(h.area), onBlur: () => setHover(null),
              onClick: () => interactive && onSelectArea!(h.area),
              onKeyDown: (e: React.KeyboardEvent) => { if (interactive && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelectArea!(h.area); } },
            } as any)}
            <title>{`${h.area} — ${h.label}`}</title>
          </g>
        );
      })}
    </svg>
  );
}
