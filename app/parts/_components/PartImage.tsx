'use client';
import type { Part } from '@/lib/data/parts';
import { useStore } from '@/lib/store';

const AREA_COLORS: Record<string, string> = {
  'Appliances': '#8aa6c1', 'Body & Panels': '#a3b4c4', 'Chassis & Running Gear': '#7d8a96', 'Doors & Windows': '#9cc3d5',
  'Electrical': '#e0b85a', 'Furniture': '#c9a27a', 'Gas': '#e48a6a', 'Graphics & Decals': '#b49cd0', 'Plumbing': '#79b4c9',
  'Small Fittings': '#b8bcc2', 'Soft Furnishings': '#d3a1a8', 'Workshop Consumables': '#a8c49a', 'Despatch Kit': '#c4c4a0',
};

function Glyph({ func }: { func: string }) {
  const s = { stroke: '#2b3440', strokeWidth: 3, fill: 'none', strokeLinecap: 'round' as const };
  if (func === 'Screws') return <g {...s}><circle cx="50" cy="26" r="12" fill="#eef1f4" /><path d="M44 26h12M50 20v12" /><path d="M50 38v40M44 44l12 6M44 54l12 6M44 64l12 6" /></g>;
  if (func === 'Nuts & Washers') return <g {...s}><polygon points="50,22 74,36 74,64 50,78 26,64 26,36" fill="#eef1f4" /><circle cx="50" cy="50" r="11" /></g>;
  if (func === 'Hinges') return <g {...s}><rect x="22" y="30" width="26" height="40" fill="#eef1f4" /><rect x="52" y="30" width="26" height="40" fill="#eef1f4" /><path d="M50 26v48" /></g>;
  if (func.includes('Pipe') || func === 'Taps' || func === 'Waste') return <g {...s}><path d="M20 50h60M50 50v30" strokeWidth={10} stroke="#9aa3ad" /><path d="M20 50h60M50 50v30" /></g>;
  if (func === 'Lighting') return <g {...s}><circle cx="50" cy="44" r="18" fill="#fff6cc" /><path d="M42 66h16M44 74h12" /></g>;
  if (func.includes('Blind') || func === 'Window' || func === 'Rooflight') return <g {...s}><rect x="20" y="24" width="60" height="52" fill="#eaf4fb" /><path d="M20 40h60M20 50h60M20 60h60" /></g>;
  if (func === 'Cushions' || func === 'Mattress') return <g {...s}><rect x="18" y="34" width="64" height="32" rx="10" fill="#f5e7ea" /></g>;
  if (func === 'Regulator' || func === 'Hose' || func === 'Valves') return <g {...s}><circle cx="44" cy="50" r="16" fill="#eef1f4" /><path d="M60 50h22M44 34v-10" /></g>;
  return <g {...s}><rect x="26" y="30" width="48" height="40" rx="4" fill="#eef1f4" /><path d="M26 42h48" /></g>;
}

export default function PartImage({ part, size = 110 }: { part: Part; size?: number }) {
  const { lab } = useStore();
  const allBroken = (lab.breaks ?? []).includes('images-broken');
  if (part.image === 'none' && !allBroken) return <div className="pimg pimg-none" style={{ width: size, height: size * 0.8 }} aria-label="No image available" />;
  if (part.image === 'broken' || allBroken) return <img className="pimg" src={`/parts-img/${part.partNo}-missing.jpg`} alt={`Photo of ${part.desc}`} width={size} height={size * 0.8} />;
  return (
    <svg className="pimg" width={size} height={size * 0.8} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Illustration: ${part.desc}`}>
      <rect x="2" y="2" width="96" height="96" rx="6" fill={AREA_COLORS[part.area] ?? '#ccc'} opacity=".35" />
      <Glyph func={part.func} />
    </svg>
  );
}
