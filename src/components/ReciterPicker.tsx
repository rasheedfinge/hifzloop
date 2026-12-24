import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Search, X, Headphones } from "lucide-react";
import { reciterLabel, type Reciter } from "../engine/dataLoader";

function matches(r: Reciter, q: string) {
  if (!q) return true;
  const hay = `${r.name} ${r.arabicName || ""} ${r.variant || ""} ${r.riwayah || ""} ${r.style || ""}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((part) => hay.includes(part));
}

interface ListProps {
  reciters: Reciter[];
  reciterId: string;
  onSelect: (id: string) => void;
  compact?: boolean;
}

export function ReciterList({ reciters, reciterId, onSelect, compact }: ListProps) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => reciters.filter((r) => matches(r, query.trim())), [reciters, query]);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!query) activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [query]);

  return (
    <div className={`reciter-picker ${compact ? "compact" : ""}`}>
      <label className="reciter-search">
        <Search size={16} />
        <input
          type="search"
          placeholder={`Search ${reciters.length} reciters`}
          aria-label="Search reciters"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button type="button" className="reciter-search-clear" onClick={() => setQuery("")} aria-label="Clear reciter search">
            <X size={14} />
          </button>
        )}
      </label>
      <div className="reciter-list" role="listbox" aria-label="Reciters">
        {filtered.map((r) => {
          const active = r.id === reciterId;
          return (
            <button
              type="button"
              role="option"
              aria-selected={active}
              key={r.id}
              ref={active ? activeRef : undefined}
              className={`reciter-row ${active ? "active" : ""}`}
              data-reciter-id={r.id}
              onClick={() => onSelect(r.id)}
            >
              <span className="reciter-row-icon" aria-hidden="true">
                <Headphones size={15} />
              </span>
              <span className="reciter-row-text">
                <b>
                  {r.name}
                  {r.variant && <em className="reciter-variant">{r.variant}</em>}
                </b>
                <small>
                  {r.arabicName && (
                    <span dir="rtl" lang="ar" className="reciter-ar">
                      {r.arabicName}
                    </span>
                  )}
                  {r.riwayah && <span className="reciter-riwayah">{r.riwayah}</span>}
                </small>
              </span>
              <span className={`reciter-count ${r.surahTotal === 114 ? "full" : ""}`}>
                {r.surahTotal ?? 114} surahs
              </span>
              <span className={`reciter-check ${active ? "on" : ""}`} aria-hidden="true">
                {active && <Check size={14} strokeWidth={3} />}
              </span>
            </button>
          );
        })}
        {filtered.length === 0 && <div className="reciter-empty">No reciters match “{query}”.</div>}
      </div>
      <div className="reciter-list-foot">
        {query ? `${filtered.length} of ${reciters.length} reciters` : `${reciters.length} reciters with ayah timings · via MP3Quran.net`}
      </div>
    </div>
  );
}

interface SheetProps extends ListProps {
  open: boolean;
  onClose: () => void;
}

export function ReciterSheet({ open, onClose, ...list }: SheetProps) {
  if (!open) return null;
  const current = list.reciters.find((r) => r.id === list.reciterId);
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Choose reciter" onClick={onClose}>
      <div className="modal-sheet reciter-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="privacy-head">
          <div className="privacy-title">
            <Headphones size={20} />
            <h2>Choose reciter</h2>
          </div>
          <button className="icon-close" onClick={onClose} aria-label="Close reciter picker">
            <X size={18} />
          </button>
        </div>
        <div className="reciter-current">Now playing: <b>{reciterLabel(current)}</b></div>
        <div className="modal-body reciter-sheet-body">
          <ReciterList
            {...list}
            onSelect={(id) => {
              list.onSelect(id);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
