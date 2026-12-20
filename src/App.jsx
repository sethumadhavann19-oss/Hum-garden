import { useEffect, useRef, useState } from "react";

const COLS = 16;
// Pentatonic scale, top row = highest pitch
const ROWS = [
  { hz: 523.25, color: "#f2a7b8" },
  { hz: 440.0, color: "#f4b942" },
  { hz: 392.0, color: "#e98a5b" },
  { hz: 329.63, color: "#b7d98b" },
  { hz: 293.66, color: "#8fc1e3" },
  { hz: 261.63, color: "#a99bdc" },
  { hz: 220.0, color: "#7fd1b9" },
];
const MAX_GROWTH = 4;

export default function App() {
  const [grid, setGrid] = useState({});
  const [step, setStep] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [bpm, setBpm] = useState(100);
  const gridRef = useRef(grid);
  const stepRef = useRef(-1);
  const ctxRef = useRef(null);
  gridRef.current = grid;

  const getCtx = () => {
    if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    if (ctxRef.current.state === "suspended") ctxRef.current.resume();
    return ctxRef.current;
  };

  const hum = (hz, growth) => {
    const ctx = getCtx();
    const t = ctx.currentTime;
    const out = ctx.createGain();
    const peak = 0.05 + growth * 0.035;
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(peak, t + 0.03);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 + growth * 0.35);
    out.connect(ctx.destination);
    [["sine", 0], ["triangle", 6]].forEach(([type, detune]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz;
      o.detune.value = detune;
      o.connect(out);
      o.start(t);
      o.stop(t + 1.2 + growth * 0.35);
    });
  };

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      stepRef.current = (stepRef.current + 1) % COLS;
      const c = stepRef.current;
      setStep(c);
      const grown = {};
      ROWS.forEach((row, r) => {
        const g = gridRef.current[`${r}-${c}`];
        if (g) {
          hum(row.hz, g);
          grown[`${r}-${c}`] = Math.min(g + 1, MAX_GROWTH);
        }
      });
      if (Object.keys(grown).length) setGrid((prev) => ({ ...prev, ...grown }));
    }, 60000 / bpm / 2);
    return () => clearInterval(id);
  }, [playing, bpm]);

  const toggle = (r, c) => {
    const k = `${r}-${c}`;
    setGrid((prev) => {
      const next = { ...prev };
      if (next[k]) delete next[k];
      else {
        next[k] = 1;
        hum(ROWS[r].hz, 1);
      }
      return next;
    });
  };

  const stop = () => {
    setPlaying(false);
    setStep(-1);
    stepRef.current = -1;
  };

  const count = Object.keys(grid).length;

  return (
    <main className="app">
      <header className="head">
        <h1>Hum Garden</h1>
        <p>
          Click the soil to plant a note. Start the sun and it sweeps left to right; every plant hums as the light
          reaches it, and grows a little each time.
        </p>
      </header>

      <div className="controls">
        <button className="primary" onClick={() => { getCtx(); playing ? stop() : setPlaying(true); }}>
          {playing ? "Stop the sun" : "Start the sun"}
        </button>
        <label className="tempo">
          Tempo {bpm}
          <input type="range" min="60" max="180" value={bpm} onChange={(e) => setBpm(+e.target.value)} />
        </label>
        <button onClick={() => { stop(); setGrid({}); }} disabled={!count}>Clear garden</button>
        <span className="count">{count} {count === 1 ? "plant" : "plants"}</span>
      </div>

      <div className="bed" role="grid" aria-label="Garden of notes">
        {ROWS.map((row, r) =>
          Array.from({ length: COLS }, (_, c) => {
            const g = grid[`${r}-${c}`] || 0;
            return (
              <button
                key={`${r}-${c}`}
                role="gridcell"
                aria-label={`Row ${r + 1}, column ${c + 1}${g ? ", planted" : ""}`}
                className={`soil${c === step ? " lit" : ""}${c % 4 === 0 ? " beat" : ""}`}
                onClick={() => toggle(r, c)}
              >
                {g > 0 && (
                  <span
                    className={`plant${c === step ? " pulse" : ""}`}
                    style={{ background: row.color, transform: `scale(${0.3 + g * 0.17})` }}
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </main>
  );
}
