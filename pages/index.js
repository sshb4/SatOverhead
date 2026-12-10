import { useEffect, useState } from "react";
import Head from "next/head";
import * as satellite from "satellite.js";
import {
  SAT_INFO,
  computePasses,
  compass,
} from "../lib/satellites";

function fmtTime(d) {
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function fmtTimeRange(start, end) {
  const startTime = fmtTime(start);
  const endTime = fmtTime(end);
  const startPeriod = startTime.slice(-2);
  const endPeriod = endTime.slice(-2);
  if (startPeriod === endPeriod) {
    return `${startTime.slice(0, -3)} – ${endTime}`;
  }
  return `${startTime} – ${endTime}`;
}

function fmtDate(d) {
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

// Sky plot: the sky as seen from above, N at the top.
// Center = straight overhead, outer ring = horizon. The arc is the path
// the satellite takes across the sky, dot = highest point.
function SkyPlot({ track }) {
  const size = 150;
  const c = size / 2;
  const R = 62;
  const pts = track.map(({ az, el }) => {
    const r = ((90 - el) / 90) * R;
    const a = (az * Math.PI) / 180;
    return [c + r * Math.sin(a), c - r * Math.cos(a)];
  });
  if (pts.length < 2) return null;
  const path = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const [px, py] = pts.reduce((best, p, i) => {
    const el = track[i].el;
    return el > track[best[2]].el ? [p[0], p[1], i] : best;
  }, [pts[0][0], pts[0][1], 0]);
  const [sx, sy] = pts[0];

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="sky path">
      <circle cx={c} cy={c} r={R} fill="rgba(125,211,252,0.05)" stroke="#334155" />
      <circle cx={c} cy={c} r={(R * 2) / 3} fill="none" stroke="#1e293b" />
      <circle cx={c} cy={c} r={R / 3} fill="none" stroke="#1e293b" />
      <line x1={c} y1={c - R} x2={c} y2={c + R} stroke="#1e293b" />
      <line x1={c - R} y1={c} x2={c + R} y2={c} stroke="#1e293b" />
      <text x={c} y={c - R - 5} fill="#64748b" fontSize="10" textAnchor="middle">N</text>
      <text x={c} y={c + R + 12} fill="#64748b" fontSize="10" textAnchor="middle">S</text>
      <text x={c + R + 6} y={c + 3} fill="#64748b" fontSize="10" textAnchor="middle">E</text>
      <text x={c - R - 6} y={c + 3} fill="#64748b" fontSize="10" textAnchor="middle">W</text>
      <path d={path} fill="none" stroke="#7dd3fc" strokeWidth="2" />
      <circle cx={sx} cy={sy} r="3" fill="#34d399" />
      <circle cx={px} cy={py} r="4.5" fill="#fbbf24" />
    </svg>
  );
}

function PassCard({ p, next }) {
  const info = SAT_INFO[p.name] || {};
  const mins = Math.round((p.end - p.start) / 60000);
  return (
    <li className="card">
      <div className="card-head">
        <div>
          <h2>{p.name}</h2>
          <div className="sub">{info.fullName || ""}</div>
          <div className="visible-time">
            Visible {fmtDate(p.start)} · {fmtTimeRange(p.start, p.end)}
          </div>
        </div>
        {next && <span className="badge">NEXT UP</span>}
      </div>

      <div className="card-body">
        <div className="info">
          <div className="dir">
            look {compass(p.startAz)} <span className="arrow">→</span>{" "}
            {compass(p.maxAz)} <span className="arrow">→</span> {compass(p.endAz)}
          </div>
          <div className="dir-detail">
            rises in the {compass(p.startAz)} · peaks in the {compass(p.maxAz)} · sets in the {compass(p.endAz)}
          </div>

          <div className="stats">
            <div><span>highest point</span><strong>{Math.round(p.maxEl)}° up</strong></div>
            <div><span>duration</span><strong>{mins} min</strong></div>
            {p.speedKmh && <div><span>speed</span><strong>{Math.round(p.speedKmh).toLocaleString()} km/h</strong></div>}
            {p.altKm && <div><span>altitude</span><strong>{Math.round(p.altKm)} km</strong></div>}
          </div>

          <dl>
            <div><dt>who made it</dt><dd>{info.origin || "—"}</dd></div>
            <div><dt>why it's up there</dt><dd>{info.purpose || "—"}</dd></div>
            <div><dt>size</dt><dd>{info.size || "—"}</dd></div>
            <div><dt>launched</dt><dd>{info.launched || "—"}</dd></div>
          </dl>
        </div>

        <div className="plot">
          <SkyPlot track={p.track} />
          <div className="legend">
            <span><i className="dot green" /> rises</span>
            <span><i className="dot amber" /> highest</span>
          </div>
        </div>
      </div>

    </li>
  );
}

export default function Home() {
  const [passes, setPasses] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/api/tle")
      .then((r) => r.json())
      .then((tles) => {
        const now = new Date();
        const all = [];
        for (const tle of tles) {
          if (!tle.line1 || !tle.line2) continue;
          const satrec = satellite.twoline2satrec(tle.line1, tle.line2);
          const found = computePasses(satrec, now, 24);
          for (const p of found) all.push({ ...p, name: tle.name });
        }
        all.sort((a, b) => a.start - b.start);
        setPasses(all);
      })
      .catch(() => setError("could not load satellite data"));
  }, []);

  return (
    <main>
      <Head>
        <title>OVERHEAD — satellites over St. George</title>
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      </Head>
      <div className="stars" />
      <header>
        <h1>OVERHEAD</h1>
        <p>Satellites you can spot over St. George, UT · next 24 hours</p>
      </header>
      {error && <p className="msg">{error}</p>}
      {!passes && !error && <p className="msg">Scanning the sky…</p>}
      {passes && passes.length === 0 && (
        <p className="msg">No passes above 10° in the next 24 hours.</p>
      )}
      {passes && passes.length > 0 && (
        <ul>
          {passes.map((p, i) => (
            <PassCard key={i} p={p} next={i === 0} />
          ))}
        </ul>
      )}
      <footer>orbit data: CelesTrak TLEs · positions computed in your browser</footer>
      <style jsx>{`
        main {
          font-family: system-ui, sans-serif;
          max-width: 720px;
          margin: 0 auto;
          padding: 40px 20px 60px;
          background: #05070f;
          color: #e2e8f0;
          min-height: 100vh;
          position: relative;
        }
        .stars {
          position: fixed;
          inset: 0;
          pointer-events: none;
          background-image:
            radial-gradient(1px 1px at 12% 22%, #fff, transparent),
            radial-gradient(1px 1px at 32% 68%, #cbd5e1, transparent),
            radial-gradient(1.5px 1.5px at 48% 12%, #fff, transparent),
            radial-gradient(1px 1px at 64% 38%, #94a3b8, transparent),
            radial-gradient(1px 1px at 78% 82%, #fff, transparent),
            radial-gradient(1.5px 1.5px at 88% 18%, #e2e8f0, transparent),
            radial-gradient(1px 1px at 22% 88%, #fff, transparent),
            radial-gradient(1px 1px at 96% 55%, #cbd5e1, transparent);
        }
        header { position: relative; margin-bottom: 28px; }
        h1 {
          font-size: 2.6rem;
          letter-spacing: 0.18em;
          margin: 0;
          background: linear-gradient(90deg, #7dd3fc, #a78bfa, #f472b6);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        header p { color: #94a3b8; margin: 6px 0 0; }
        .msg { color: #94a3b8; }
        ul { list-style: none; padding: 0; margin: 0; position: relative; }
        .card {
          background: rgba(15, 23, 42, 0.85);
          border: 1px solid #1e293b;
          border-radius: 16px;
          padding: 20px;
          margin-bottom: 18px;
          box-shadow: 0 0 40px rgba(125, 211, 252, 0.06);
        }
        .card-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
        }
        h2 { margin: 0; font-size: 1.5rem; }
        .sub { color: #94a3b8; font-size: 0.9rem; margin-top: 2px; }
        .visible-time { color: #67e8f9; font-weight: 700; margin-top: 6px; }
        .badge {
          background: linear-gradient(90deg, #7dd3fc, #a78bfa);
          color: #0f172a;
          font-weight: 700;
          font-size: 0.7rem;
          letter-spacing: 0.08em;
          padding: 5px 10px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .card-body { display: flex; gap: 20px; margin-top: 14px; }
        .info { flex: 1; min-width: 0; }
        .dir { font-size: 1.15rem; font-weight: 700; }
        .arrow { color: #7dd3fc; }
        .dir-detail { color: #94a3b8; font-size: 0.85rem; margin-top: 4px; }
        .stats {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 8px 16px;
          margin: 16px 0;
        }
        .stats span { display: block; color: #64748b; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; }
        .stats strong { font-size: 1.05rem; }
        dl { margin: 0; font-size: 0.9rem; }
        dl div { display: flex; gap: 8px; padding: 5px 0; border-top: 1px solid #1e293b; }
        dt { color: #64748b; min-width: 110px; flex-shrink: 0; }
        dd { margin: 0; }
        .plot { flex-shrink: 0; text-align: center; }
        .legend { font-size: 0.75rem; color: #94a3b8; margin-top: 4px; display: flex; gap: 12px; justify-content: center; }
        .dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 4px; }
        .dot.green { background: #34d399; }
        .dot.amber { background: #fbbf24; }
        .when { margin-top: 14px; color: #7dd3fc; font-weight: 600; }
        footer { color: #475569; font-size: 0.8rem; text-align: center; margin-top: 28px; position: relative; }
        @media (max-width: 560px) {
          .card-body { flex-direction: column; }
          .plot { text-align: left; }
          h1 { font-size: 2rem; }
        }
      `}</style>
      <style jsx global>{`
        body { margin: 0; background: #05070f; }
      `}</style>
    </main>
  );
}
