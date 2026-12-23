import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Car,
  CirclePlay,
  History,
  SlidersHorizontal,
  LockKeyhole,
  ArrowRight,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  ChevronRight,
  BookOpen,
  Headphones,
  Search,
  ChevronDown,
} from "lucide-react";
import {
  loadCatalog,
  loadSurah,
  audioUrl,
  type Catalog,
  type SurahData,
} from "./engine/dataLoader";
import { chunkSurah, type Chunk } from "./engine/chunker";
import {
  SessionEngine,
  phases,
  type Preset,
  type Snapshot,
} from "./engine/sessionEngine";
import {
  readProgress,
  saveProgress,
  promote,
  learning,
  type Progress,
} from "./engine/srs";
import {
  downloaded,
  downloadAudio,
  removeAudio,
  cacheSize,
  playableUrl,
} from "./engine/offlineCache";
import "./style.css";
const sciencePillars = [
  { title: 'Active recall', line: 'Silence is where the memory forms', body: 'Reciting along with the reciter feels fluent, because his voice is quietly prompting you. That fluency can vanish the moment the audio stops. The silence gaps ask you to pull the verse out of your own head, and that effort is what moves it into long-term memory.' },
  { title: 'Gradual cue fading', line: 'The training wheels come off slowly', body: 'Going straight from listening to reciting alone is too big a jump. Each loop steps down gently — listen, recite along, echo after him, a short prompt then silence, then solo — so the help fades before you ever stall.' },
  { title: 'Chunking & chaining', line: 'Short pieces, linked together', body: 'Looping a short chunk of 2–3 ayat binds them into one unit. The final “Link” stage starts from the chunk before, joining the end of one piece to the start of the next, so you don’t blank between verses in salah.' },
  { title: 'Speaking out loud', line: 'Your own voice makes it stick', body: 'Saying the ayat out loud brings in your speech muscles and the sound of your own voice on top of listening. That leaves a much stronger memory trace than listening silently.' },
  { title: 'Spaced repetition', line: 'Back just before it fades', body: 'When you tap Lock In & Advance, the chunk comes back right as it starts to slip — after 1 day, then 3, 7, 14 and 30. Each slightly effortful recall tells your brain this is worth keeping.' },
];
const initial: Snapshot = {
  stage: 0,
  repeat: 1,
  total: 3,
  label: "READY TO BEGIN",
  remaining: 0,
  duration: 0,
  playing: false,
};
function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null),
    [tab, setTab] = useState("Drive"),
    [id, setId] = useState(72),
    [reciterId, setReciterId] = useState(
      localStorage.getItem("hifz-reciter") || "253",
    ),
    [preset, setPreset] = useState<Preset>(
      (localStorage.getItem("hifz-preset") as Preset) || "standard",
    ),
    [mult, setMult] = useState(
      Number(localStorage.getItem("hifz-mult") || 1.2),
    ),
    [speed, setSpeed] = useState(
      Number(localStorage.getItem("hifz-speed") || 1),
    ),
    [english, setEnglish] = useState(false),
    [all, setAll] = useState(false),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("All stages"),
    [data, setData] = useState<SurahData | null>(null),
    [progress, setProgress] = useState<Progress>(readProgress),
    [snap, setSnap] = useState(initial),
    [current, setCurrent] = useState(0),
    [queue, setQueue] = useState<number[]>([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(""),
    [offline, setOffline] = useState<Record<string, boolean>>({}),
    [size, setSize] = useState(0),
    [downloadProgress, setDownloadProgress] = useState(""),
    [car, setCar] = useState(false),
    [allData, setAllData] = useState<Record<number, SurahData>>({});
  const engine = useRef<SessionEngine | null>(null),
    progressRef = useRef(progress),
    queueRef = useRef(queue),
    currentRef = useRef(current),
    chunksRef = useRef<Chunk[]>([]);
  progressRef.current = progress;
  queueRef.current = queue;
  currentRef.current = current;
  const reciter = catalog?.reciters.find((r) => r.id === reciterId),
    surah = catalog?.suwar.find((s) => s.id === id);
  const chunks = useMemo(
    () =>
      data && data.timings[reciterId]
        ? chunkSurah(id, data.timings[reciterId], data.ayahs)
        : [],
    [data, id, reciterId],
  );
  chunksRef.current = chunks;
  useEffect(() => {
    loadCatalog()
      .then(setCatalog)
      .catch((e) => setError(String(e)));
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .catch(console.error);
  }, []);
  useEffect(() => {
    if (!catalog) return;
    Promise.all(
      catalog.playlistSurahIds.map((i) => loadSurah(i, reciterId, true)),
    )
      .then((ds) =>
        setAllData(Object.fromEntries(ds.map((d) => [d.surahId, d]))),
      )
      .catch(console.error);
  }, [catalog, reciterId]);
  useEffect(() => {
    if (!surah) return;
    engine.current?.destroy();
    engine.current = null;
    setSnap(initial);
    setData(null);
    setCurrent(0);
    setQueue([]);
    setError("");
    if (reciter && !surah.reciters[reciter.key]) {
      setError(
        "This reciter does not have a recording for this surah. Choose another reciter.",
      );
      return;
    }
    loadSurah(id, reciterId, surah.inPlaylist)
      .then((d) => {
        setData(d);
        setAllData((old) => ({ ...old, [id]: d }));
      })
      .catch((e) => setError(e.message));
  }, [id, reciterId, surah, reciter]);
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);
  useEffect(() => {
    localStorage.setItem("hifz-reciter", reciterId);
    localStorage.setItem("hifz-preset", preset);
    localStorage.setItem("hifz-mult", String(mult));
    localStorage.setItem("hifz-speed", String(speed));
  }, [reciterId, preset, mult, speed]);
  async function refreshOffline() {
    if (!catalog || !reciter) return;
    try {
      const pairs = await Promise.all(
        catalog.playlistSurahIds.map(
          async (i) => [i, await downloaded(audioUrl(reciter, i))] as const,
        ),
      );
      setOffline(Object.fromEntries(pairs));
      setSize(await cacheSize());
    } catch {
      setError("Offline storage is unavailable in this browser.");
    }
  }
  useEffect(() => {
    void refreshOffline();
  }, [catalog, reciterId]);
  function markNext() {
    const c = chunksRef.current[currentRef.current];
    if (!c) return;
    setProgress((p) => ({
      ...p,
      chunks: { ...p.chunks, [c.id]: promote(p.chunks[c.id]) },
    }));
    const remaining = queueRef.current.slice(1);
    setQueue(remaining);
    const next =
      remaining[0] ??
      chunksRef.current.findIndex(
        (x) =>
          x.index > c.index &&
          progressRef.current.chunks[x.id]?.status !== "mastered",
      );
    if (next >= 0) {
      setCurrent(next);
      startChunk(
        next,
        progressRef.current.chunks[chunksRef.current[next].id]?.nextReviewAt &&
          new Date(
            progressRef.current.chunks[chunksRef.current[next].id]
              .nextReviewAt!,
          ).getTime() <= Date.now()
          ? "quick"
          : preset,
      );
    } else {
      engine.current?.destroy();
      engine.current = null;
      setSnap({ ...initial, label: "SESSION COMPLETE" });
      setError("Session complete. Beautiful work.");
    }
  }
  function repeat() {
    const c = chunksRef.current[currentRef.current];
    if (c)
      setProgress((p) => ({
        ...p,
        chunks: { ...p.chunks, [c.id]: learning(p.chunks[c.id]) },
      }));
    engine.current?.restart();
  }
  async function startChunk(index: number, chosen: Preset) {
    if (!data || !reciter || !surah || !chunks[index]) return;
    engine.current?.destroy();
    const c = chunks[index];
    try {
      const url = await playableUrl(audioUrl(reciter, id));
      const e = new SessionEngine({
        url,
        chunk: c,
        previous: chunks[index - 1] || null,
        timings: data.timings[reciterId],
        preset: chosen,
        multiplier: mult,
        speed,
        title: surah.englishName,
        artist: reciter.name,
        chunkCount: chunks.length,
        onUpdate: setSnap,
        onComplete: markNext,
        onNext: markNext,
        onRepeat: repeat,
      });
      engine.current = e;
      setCurrent(index);
      await e.start();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }
  function startToday() {
    if (!chunks.length) return;
    let seconds = 0;
    const due = chunks
      .filter((c) => {
        const s = progress.chunks[c.id];
        return (
          s?.nextReviewAt && new Date(s.nextReviewAt).getTime() <= Date.now()
        );
      })
      .filter((c) => {
        if (seconds + c.durationMs / 1000 > 180 && seconds > 0) return false;
        seconds += c.durationMs / 1000;
        return true;
      })
      .map((c) => c.index);
    const next = chunks.find(
      (c) =>
        !due.includes(c.index) && progress.chunks[c.id]?.status !== "mastered",
    )?.index;
    const q = [...due, ...(next === undefined ? [] : [next])];
    setQueue(q);
    queueRef.current = q;
    if (q.length) void startChunk(q[0], due.length ? "quick" : preset);
    else setError("All chunks are mastered. Choose a chunk to review.");
  }
  async function downloadOne(i: number) {
    if (!reciter) return;
    setBusy(String(i));
    setError("");
    try {
      await downloadAudio(audioUrl(reciter, i), (n, t) =>
        setDownloadProgress(
          t
            ? `${Math.round((n / t) * 100)}%`
            : `${(n / 1048576).toFixed(1)} MB`,
        ),
      );
      await refreshOffline();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy("");
      setDownloadProgress("");
    }
  }
  const playlist = catalog?.suwar.filter((s) => s.inPlaylist) || [];
  const pages = new Set<number>();
  playlist.forEach((s) => {
    for (let p = s.startPage; p <= s.endPage; p++) pages.add(p);
  });
  const verses = playlist.reduce((n, s) => n + s.numberOfAyahs, 0);
  const mastery = useMemo(() => {
    let total = 0,
      mastered = 0,
      verses = 0;
    const pageCounts: Record<number, { all: number; done: number }> = {};
    for (const d of Object.values(allData)) {
      const cs = chunkSurah(d.surahId, d.timings[reciterId] || [], d.ayahs);
      total += cs.length;
      for (const c of cs) {
        const done = progress.chunks[c.id]?.status === "mastered";
        if (done) {
          mastered++;
          verses += c.ayahs.length;
        }
        for (const a of c.ayahs) {
          const p = pageCounts[a.page] || { all: 0, done: 0 };
          p.all++;
          if (done) p.done++;
          pageCounts[a.page] = p;
        }
      }
    }
    return {
      total,
      mastered,
      verses,
      pages: Object.values(pageCounts).filter((p) => p.all === p.done).length,
    };
  }, [allData, progress, reciterId]);
  const selected = chunks[current];
  const stageName = (i: number) =>
    progress.stages[i] ||
    (catalog?.playlistSurahIds.includes(i) ? "Audio-familiar" : "Not started");
  const filtered = (catalog?.suwar || []).filter(
    (s) =>
      (all || s.inPlaylist) &&
      `${s.id} ${s.englishName} ${s.arabicName}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (filter === "All stages" || stageName(s.id) === filter),
  );
  function practice(i: number) {
    setId(i);
    setTab("Drive");
    if (i === id) window.scrollTo(0, 0);
  }
  const reviewItems = playlist.flatMap(s => {
    const d = allData[s.id];
    if (!d) return [];
    return chunkSurah(d.surahId, d.timings[reciterId] || [], d.ayahs).flatMap(c => {
      const state = progress.chunks[c.id];
      return state?.nextReviewAt && Number.isFinite(new Date(state.nextReviewAt).getTime())
        ? [{ surah: s, chunk: c, state, date: new Date(state.nextReviewAt).getTime() }] : [];
    });
  }).sort((a, b) => a.date - b.date);
  const now = Date.now();
  const due = reviewItems.filter(item => item.date <= now);
  const upcoming = reviewItems.filter(item => item.date > now);
  const dueText = (date: number) => {
    const day = (value: number) => { const d = new Date(value); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
    const days = Math.round((day(date) - day(now)) / 86400000);
    return days === 0 ? 'Due today' : days > 0 ? `Due in ${days} ${days === 1 ? 'day' : 'days'}` : `${-days} ${days === -1 ? 'day' : 'days'} overdue`;
  };
  const range = (c: Chunk) => `${c.startAyah}–${c.endAyah}`;
  const amount = Math.max(0, Math.min(100, snap.duration ? 100 * (1 - snap.remaining / snap.duration) : 0));
  const clock = snap.remaining > 0 ? `${Math.floor(snap.remaining / 60)}:${String(Math.ceil(snap.remaining % 60) % 60).padStart(2, '0')}` : '—:—';
  const wave = <svg viewBox="0 0 390 60" fill="none" stroke="currentColor" strokeWidth="2" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 18c30-14 50 14 80 0s50 14 80 0 50 14 80 0 50 14 80 0 50 14 80 0"/><path d="M-10 34c30-14 50 14 80 0s50 14 80 0 50 14 80 0 50 14 80 0 50 14 80 0" opacity=".6"/><path d="M-10 50c30-14 50 14 80 0s50 14 80 0 50 14 80 0 50 14 80 0 50 14 80 0" opacity=".35"/></svg>;
  const hero = (title: string, kicker: string, children?: React.ReactNode) => <header className="hero"><div className="sun-deco"/><div className="hero-content"><div className="kicker">{kicker}</div><h1>{title}</h1>{children}</div><div className="wave-hero">{wave}</div></header>;
  const todayButton = <button className="today" onClick={() => { setTab('Drive'); startToday(); }}><span><b>Start today's hifz</b><small>Due reviews first, then your next chunk</small></span><ChevronRight/></button>;
  const reviewList = (items: typeof reviewItems) => <div className="group-list">{items.map(({surah: s, chunk: c, state, date}) => <article className="review-row" key={c.id}><div className="number">{s.id}</div><div className="surah-name"><b>{s.englishName}</b><span>Ayahs {range(c)} · {state.status}</span><span className="tag">{dueText(date)}</span></div><div className="review-end"><span className="surah-arabic" dir="rtl" lang="ar">{s.arabicName}</span><button className="round-play" onClick={() => practice(s.id)} aria-label={`Open ${s.englishName} ayahs ${range(c)} in Player`}><Play size={17} fill="currentColor"/></button></div></article>)}</div>;
  return <div className={car ? 'app car-mode' : 'app'}>
    <main>
      {error && <div className="notice" role="status">{error}<button onClick={() => setError('')} aria-label="Dismiss notice">×</button></div>}
      {tab === 'Drive' && <>
        <div className="player-hero">
          <div className="player-top"><div className="brand"><span className="mark"/>HIFZLOOP</div><button className="car-toggle" onClick={() => { setCar(!car); if (!car) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen?.(); }}><Car size={17}/>{car ? 'Exit car mode' : 'Car Mode'}</button></div>
          <div className="player-title"><div><h1>{surah?.englishName || 'Choose a surah'}</h1><div className="player-meta">Surah {id}{selected ? ` · Ayahs ${range(selected)} · Page ${selected.ayahs[0]?.page ?? '—'}` : ' · Loading verses…'}</div></div><div className="player-arabic" dir="rtl" lang="ar">{surah?.arabicName}</div></div>
          <div className="player-options"><div className="reciter"><Headphones size={16}/>{reciter?.name || 'Reciter'} <span>· &nbsp;{speed}× speed</span></div><label className="choose-surah"><span className="sr-only">Change surah</span><select aria-label="Choose surah" value={id} onChange={e => setId(Number(e.target.value))}>{catalog?.suwar.map(s => <option key={s.id} value={s.id}>{s.id}. {s.englishName}</option>)}</select></label></div>
        </div>
        <div className="player-body">
          <section className="stage-card card"><div className="stage-line"><i/> <strong>Stage {Math.min(snap.stage + 1, phases.length)} · {phases[snap.stage] || 'Complete'}</strong><span className="pill">Rep {snap.repeat}/{snap.total}</span></div><div className="phase-row">{phases.map((p,i) => <span key={p} className={`phase ${i === snap.stage ? 'active' : i < snap.stage ? 'done' : ''}`}>{p}</span>)}</div><div className="stage-detail"><span>{snap.label}</span><span>{clock}</span></div></section>
          <section className="verse card"><div className="verse-wave">{wave}</div><div className="verse-head"><span className="pill">Chunk {selected ? current + 1 : 0} of {chunks.length}</span><button onClick={() => setEnglish(!english)}>{english ? 'Hide meaning' : 'Meaning'}</button></div><div className="arabic" dir="rtl" lang="ar">{selected ? selected.ayahs.map(a => <React.Fragment key={a.number}>{a.arabic} <span className="ayah-marker">{String(a.number).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[Number(d)])}</span> </React.Fragment>) : 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'}</div>{english && <p className="translation">{selected?.ayahs.map(a => a.english).join(' ')}</p>}<div className="progress-line"><i style={{width: `${amount}%`}}/></div></section>
          <div className="controls"><button className="side-control" onClick={repeat} aria-label="Repeat chunk"><span><RotateCcw/></span>Repeat</button><div className="play-ring" style={{background: `conic-gradient(#F08A5D ${amount}%, #DCEAE8 0)`}}><button className="play" onClick={() => engine.current ? snap.playing ? engine.current.pause() : void engine.current.start() : startToday()} aria-label={snap.playing ? 'Pause' : 'Play'}>{snap.playing ? <Pause fill="currentColor"/> : <Play fill="currentColor"/>}</button></div><button className="side-control" onClick={() => engine.current?.skip()} aria-label="Skip stage"><span><SkipForward/></span>Skip stage</button></div>
          <button className="lock-button" onClick={markNext}><LockKeyhole size={20}/> Lock In &amp; Advance <ArrowRight size={20}/></button>{todayButton}
        </div>
         <section className="science" id="why-hifzloop-works" aria-labelledby="science-title">
          <div className="science-kicker"><span className="science-dot"/>The science behind HifzLoop</div>
          <h2 id="science-title">Why listening alone isn't enough</h2>
          <p className="science-hook">Your ears built the map — silence gaps train your brain to walk it alone.</p>
          <div className="science-fade card">
            <div className="fade-head"><span>How each loop fades the help</span><span className="fade-legend"><i className="lg-reciter"/>Reciter <i className="lg-you"/>You</span></div>
            <ol className="fade-strip">
              {[['Listen', 'He recites', 100, 0], ['Recite Along', 'You join in', 70, 45], ['Echo', 'He, then you', 45, 70], ['Prompted', 'Cue, then silence', 20, 90], ['Solo', 'You, from memory', 0, 100]].map(([name, hint, rec, you], i) => <li key={String(name)} className={i === 4 ? 'solo' : ''}>
                <div className="fade-bars" aria-hidden="true"><span className="bar-reciter" style={{height: `${Math.max(Number(rec), 6)}%`, opacity: Number(rec) ? 1 : .25}}/><span className="bar-you" style={{height: `${Math.max(Number(you), 6)}%`, opacity: Number(you) ? 1 : .25}}/></div>
                <b>{i + 1}. {name}</b><small>{hint}</small>
              </li>)}
            </ol>
            <div className="fade-foot"><span>← Reciter leads</span><span>Your recall takes over →</span></div>
          </div>
          <div className="science-list">
            {sciencePillars.map((p, i) => <details className="science-item card" key={p.title} open={i === 0}>
              <summary><span className="science-num">{i + 1}</span><span className="science-text"><b>{p.title}</b><small>{p.line}</small></span><ChevronDown className="science-chev" size={18}/></summary>
              <p>{p.body}</p>
            </details>)}
          </div>
          <div className="science-close"><span className="science-close-mark" aria-hidden="true">”</span><p>Your ears already built the map from years of listening. The loop stages and silence gaps train your brain to walk it on its own.</p></div>
        </section>
      </>}
      {tab === 'Tracker' && <>{hero('Library', 'Your hifz journey', <div className="hero-stats"><div><b>{playlist.length}</b><span>Surahs</span></div><div><b>{(pages.size / 604 * 100).toFixed(1)}<small>%</small></b><span>of Quran pages</span></div><div><b>{(verses / 6236 * 100).toFixed(1)}<small>%</small></b><span>of verses</span></div></div>)}<div className="body-content"><h2 className="section-title">Continue memorising</h2><div className="continue-card card"><div className="number featured">{id}</div><div className="continue-name"><b>{surah?.englishName || 'Loading…'}</b><span className="tag">{stageName(id)}</span></div><span className="continue-subtitle">{selected ? <>Ayahs {range(selected)} · <span>Chunk {current + 1} of {chunks.length}</span></> : 'Loading chunks…'}</span><span className="surah-arabic" dir="rtl" lang="ar">{surah?.arabicName}</span><button className="round-play" onClick={() => practice(id)} aria-label="Open current surah in Player"><Play size={18} fill="currentColor"/></button></div>
      <section className="coverage card"><div className="section-label">WHOLE QURAN PROGRESS</div><h2>Small steps, lasting progress.</h2><div className="mastery-stats"><div><strong>{mastery.mastered} <small>/ {mastery.total}</small></strong><span>chunks mastered</span></div><div><strong>{mastery.verses}</strong><span>verses · {(mastery.verses / 6236 * 100).toFixed(1)}%</span></div><div><strong>{mastery.pages}</strong><span>pages · {(mastery.pages / 604 * 100).toFixed(1)}%</span></div></div><div className="coverage-bottom">Your playlist covers {playlist.length} surahs · {pages.size}/604 pages ({(pages.size / 604 * 100).toFixed(1)}%) · {verses}/6,236 verses ({(verses / 6236 * 100).toFixed(1)}%) · {mastery.total ? Math.round(mastery.mastered / mastery.total * 100) : 0}% chunks mastered</div></section>
      <div className="segment"><button className={!all ? 'selected' : ''} onClick={() => setAll(false)}>My 30 Surahs</button><button className={all ? 'selected' : ''} onClick={() => setAll(true)}>All 114 Surahs</button></div><div className="filters"><label><Search size={17}/><input placeholder="Search surahs" value={search} onChange={e => setSearch(e.target.value)}/></label><select aria-label="Filter by stage" value={filter} onChange={e => setFilter(e.target.value)}><option>All stages</option><option>Not started</option><option>Audio-familiar</option><option>In progress</option><option>Prayer-ready</option></select></div><div className="list-heading">Your surahs <span>{filtered.length} surahs</span></div><div className="group-list">{filtered.map(s => { const d = allData[s.id]; const cs = d ? chunkSurah(s.id, d.timings[reciterId] || [], d.ayahs) : []; const n = cs.filter(c => progress.chunks[c.id]?.status === 'mastered').length; return <article className="surah-card" key={s.id}><div className="surah-line"><div className="number">{s.id}</div><div className="surah-name"><b>{s.englishName}</b><span>{s.numberOfAyahs} verses · {s.pages} pages {offline[s.id] ? '· Offline' : ''}</span></div><div className="surah-arabic" dir="rtl" lang="ar">{s.arabicName}</div></div><div className="card-actions"><select aria-label={`Stage for ${s.englishName}`} value={stageName(s.id)} onChange={e => setProgress(p => ({...p, stages: {...p.stages, [s.id]: e.target.value}}))}><option>Not started</option><option>Audio-familiar</option><option>In progress</option><option>Prayer-ready</option></select><button onClick={() => practice(s.id)}>Practice <ChevronRight size={15}/></button></div><div className="mastery"><span>{d ? `${n} / ${cs.length} chunks mastered` : 'Open to load chunks'}</span><div className="progress-line"><i style={{width: `${cs.length ? n / cs.length * 100 : 0}%`}}/></div></div></article>})}</div></div></>}
      {tab === 'Review' && <>{hero('Review', 'Keep your memorisation strong')}<div className="body-content"><div className="review-summary card"><b>{mastery.mastered} chunks mastered</b><span>{due.length} due now · {upcoming.length} upcoming</span></div>{todayButton}{reviewItems.length === 0 ? <div className="empty card"><h2>Nothing scheduled yet</h2><p>Complete a chunk to schedule your first review.</p></div> : <>{due.length > 0 && <><h2 className="section-title">Due now <span>{due.length} due</span></h2>{reviewList(due)}</>}{upcoming.length > 0 && <><h2 className="section-title">Upcoming <span>{upcoming.length} scheduled</span></h2>{reviewList(upcoming)}</>}</>}</div></>}
      {tab === 'Settings' && <>{hero('Settings', 'Make it yours')}<div className="body-content">
            <section className="settings card">
              <h2>Playback</h2>
              <label>
                Reciter
                <select
                  value={reciterId}
                  onChange={(e) => setReciterId(e.target.value)}
                >
                  {catalog?.reciters.map((r) => (
                    <option value={r.id} key={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Practice preset
                <select
                  value={preset}
                  onChange={(e) => setPreset(e.target.value as Preset)}
                >
                  <option value="standard">Standard</option>
                  <option value="quick">Quick Review</option>
                  <option value="deep">Deep Hifz</option>
                </select>
                <small>Changes apply when starting the next chunk.</small>
              </label>
              <label>
                Pause multiplier
                <select
                  value={mult}
                  onChange={(e) => setMult(Number(e.target.value))}
                >
                  <option value="1">1.0×</option>
                  <option value="1.2">1.2×</option>
                  <option value="1.5">1.5×</option>
                </select>
              </label>
              <label>
                Playback speed
                <select
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                >
                  <option value="0.75">0.75×</option>
                  <option value="0.9">0.9×</option>
                  <option value="1">1.0×</option>
                  <option value="1.1">1.1×</option>
                  <option value="1.25">1.25×</option>
                </select>
              </label>
            </section>
            <section className="settings card">
              <h2>Your progress</h2>
              <p>
                Your progress is stored on this device. Export a backup to keep
                it safe.
              </p>
              <div className="settings-actions">
                <button
                  className="outline"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob([JSON.stringify(progress, null, 2)], {
                        type: "application/json",
                      }),
                    );
                    a.download = "hifzloop-progress.json";
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                >
                  Export progress
                </button>
                <label className="outline import">
                  Import progress
                  <input
                    type="file"
                    accept="application/json"
                    onChange={async (e) => {
                      try {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const p = JSON.parse(await f.text());
                        if (
                          !p ||
                          typeof p.chunks !== "object" ||
                          typeof p.stages !== "object"
                        )
                          throw Error("Invalid progress file");
                        setProgress(p);
                        setError("Progress imported.");
                      } catch (err) {
                        setError(
                          err instanceof Error ? err.message : String(err),
                        );
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  className="outline danger"
                  onClick={() => {
                    if (confirm("Reset all memorization progress?"))
                      setProgress({ chunks: {}, stages: {} });
                  }}
                >
                  Reset progress
                </button>
              </div>
            </section>
<h2 className="section-title">Offline library</h2>
            <section className="coverage card">
              <div className="section-label">OFFLINE LIBRARY</div>
              <h2>{(size / 1048576).toFixed(1)} MB saved</h2>
              <p>Downloads are saved on this device for {reciter?.name}.</p>
              <button
                className="primary"
                disabled={!!busy}
                onClick={async () => {
                  for (const s of playlist
                    .filter((s) => !offline[s.id])
                    .slice(0, 3))
                    await downloadOne(s.id);
                }}
              >
                ↓ &nbsp; Download next 3 surahs
              </button>
            </section>
            <div className="list-heading">
              PLAYLIST SURAHS{" "}
              <span>
                {Object.values(offline).filter(Boolean).length} DOWNLOADED
              </span>
            </div>
            {playlist.map((s) => (
              <article className="offline-row card" key={s.id}>
                <div className="number">{s.id}</div>
                <div className="surah-name">
                  <b>{s.englishName}</b>
                  <span>
                    {s.numberOfAyahs} VERSES{" "}
                    {offline[s.id] ? "· DOWNLOADED ✓" : ""}
                  </span>
                </div>
                {offline[s.id] ? (
                  <button
                    className="outline"
                    onClick={async () => {
                      if (reciter) {
                        await removeAudio(audioUrl(reciter, s.id));
                        await refreshOffline();
                      }
                    }}
                  >
                    Delete
                  </button>
                ) : (
                  <button
                    className="outline"
                    disabled={!!busy}
                    onClick={() => void downloadOne(s.id)}
                  >
                    {busy === String(s.id)
                      ? downloadProgress || "Starting…"
                      : "Download"}
                  </button>
                )}
              </article>
            ))}
</div></>}
    </main><nav aria-label="Main navigation">{([['Drive', 'Player', CirclePlay], ['Tracker', 'Library', BookOpen], ['Review', 'Review', History], ['Settings', 'Settings', SlidersHorizontal]] as const).map(([key, label, Icon]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={23}/><span>{label}</span></button>)}</nav></div>;
}
createRoot(document.getElementById("root")!).render(<App />);
