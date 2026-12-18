'use client';
import { useEffect, useState } from 'react';
import { Breadcrumb, StatusPill } from '@/components/ui';
import { VIDEOS } from '@/lib/data/technical';
import { useCol, useStore } from '@/lib/store';

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default function Videos() {
  const { log } = useStore();
  const [cur, setCur] = useState(VIDEOS[0].id);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [cc, setCc] = useState(false);
  const [watched, setWatched] = useCol<Record<string, boolean>>('videosWatched', {});
  const v = VIDEOS.find(x => x.id === cur)!;
  const dur = v.mins * 60;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setPos(p => {
      const n = p + 15; // accelerated playback for testing: 15s per tick
      if (n >= dur) { setPlaying(false); setWatched(w => ({ ...w, [v.id]: true })); log('video-complete', { id: v.id }); return dur; }
      return n;
    }), 500);
    return () => clearInterval(id);
  }, [playing, dur, v.id, setWatched, log]);
  return (
    <>
      <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Technical', href: '/technical' }, { label: 'Training videos' }]} />
      <div className="content">
        <h1>Training videos</h1>
        <div className="bp-layout" style={{ gridTemplateColumns: '1fr 300px' }}>
          <div>
            <div className="video-player" data-testid="video-player">
              <div className="frame">{playing ? '▶ ' : '❚❚ '}{v.title}</div>
              {cc && v.captions && <div className="cc"><span>[Technician] {pos < dur / 2 ? 'First, isolate the supply before you begin.' : 'Now record the result on the service sheet.'}</span></div>}
              {cc && !v.captions && <div className="cc"><span>Captions are not available for this video.</span></div>}
              <div className="video-ctrl">
                <button className="btn btn-sm" onClick={() => { setPlaying(p => !p); log(playing ? 'video-pause' : 'video-play', { id: v.id }); }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? 'Pause' : 'Play'}</button>
                <input type="range" min={0} max={dur} value={pos} onChange={e => setPos(Number(e.target.value))} aria-label="Seek" />
                <span className="small">{fmt(pos)} / {fmt(dur)}</span>
                <button className="btn btn-sm" aria-pressed={cc} onClick={() => setCc(c => !c)}>CC</button>
              </div>
            </div>
            <h3>{v.title}</h3><p>{v.desc}</p>
            <p className="small muted">{v.level} · {v.area} · {v.mins} min · {v.captions ? 'Captions available' : 'No captions'}</p>
          </div>
          <ul className="video-list">
            {VIDEOS.map(x => (
              <li key={x.id}><button className={x.id === cur ? 'on' : ''} onClick={() => { setCur(x.id); setPos(0); setPlaying(false); }}>
                <strong>{x.title}</strong><br /><span className="small muted">{x.mins} min · {x.level}</span> {watched[x.id] && <StatusPill status="Complete" />}
              </button></li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
