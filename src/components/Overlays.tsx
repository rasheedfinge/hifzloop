import { useState } from "react";
import {
  X,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
  Headphones,
  Sparkles,
  BookOpen,
  Link2,
} from "lucide-react";
import { CHUNK_SIZE_OPTIONS, type ChunkSize } from "../engine/chunker";
import type { Reciter } from "../engine/dataLoader";

interface OnboardingProps {
  open: boolean;
  reciters: Reciter[];
  reciterId: string;
  chunkSize: ChunkSize;
  bridgeNext: boolean;
  onChangeReciter: (id: string) => void;
  onChangeChunkSize: (size: ChunkSize) => void;
  onChangeBridgeNext: (v: boolean) => void;
  onComplete: (mode: "my30" | "juz-amma") => void;
  onSkip: () => void;
}

const onboardingStages = [
  { num: "1", name: "Listen", hint: "Reciter leads", rec: 100, you: 0 },
  { num: "2", name: "Along", hint: "You join in", rec: 70, you: 45 },
  { num: "3", name: "Shadow", hint: "He, then you", rec: 45, you: 70 },
  { num: "4", name: "Recall", hint: "Silence gap", rec: 15, you: 92 },
  { num: "5", name: "Link", hint: "Chain chunks", rec: 0, you: 100 },
];

export function OnboardingModal({
  open,
  reciters,
  reciterId,
  chunkSize,
  bridgeNext,
  onChangeReciter,
  onChangeChunkSize,
  onChangeBridgeNext,
  onComplete,
  onSkip,
}: OnboardingProps) {
  const [step, setStep] = useState(0);
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Welcome to HifzLoop">
      <div className="modal-sheet onboarding-sheet">
        <div className="modal-hero">
          <div className="sun-deco" />
          <div className="modal-hero-top">
            <div className="modal-steps" aria-label={`Step ${step + 1} of 3`}>
              {[0, 1, 2].map((i) => (
                <span key={i} className={i === step ? "active" : i < step ? "done" : ""} />
              ))}
            </div>
            <button className="modal-skip" onClick={onSkip}>
              Skip
            </button>
          </div>
          {step === 0 && (
            <div className="modal-hero-body">
              <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="HifzLoop logo" className="onb-logo" />
              <div className="kicker">HANDS-FREE QURAN MEMORIZATION</div>
              <h2>Welcome to HifzLoop</h2>
              <p>Turn your daily drive into active recall — no staring at a screen required.</p>
            </div>
          )}
          {step === 1 && (
            <div className="modal-hero-body">
              <div className="kicker">STEP 2 OF 3 · TUNE YOUR LOOP</div>
              <h2>Reciter &amp; Chunk Size</h2>
              <p>Pick your voice and how many ayat to loop at once. You can change this anytime.</p>
            </div>
          )}
          {step === 2 && (
            <div className="modal-hero-body">
              <div className="kicker">STEP 3 OF 3 · CHOOSE YOUR TRACK</div>
              <h2>Where do you want to start?</h2>
              <p>Start with the curated 30-surah track or open the full 114-surah library from Juz Amma.</p>
            </div>
          )}
        </div>

        <div className="modal-body">
          {step === 0 && (
            <div className="onb-stage-panel">
              <div className="onb-stage-title">
                <Sparkles size={15} />
                <span>5-Stage Cue-Fading Loop</span>
              </div>
              <ol className="fade-strip onb-strip">
                {onboardingStages.map((s, i) => (
                  <li key={s.name} className={i === 4 ? "solo" : ""}>
                    <div className="fade-bars" aria-hidden="true">
                      <span
                        className="bar-reciter"
                        style={{ height: `${Math.max(s.rec, 6)}%`, opacity: s.rec ? 1 : 0.25 }}
                      />
                      <span
                        className="bar-you"
                        style={{ height: `${Math.max(s.you, 6)}%`, opacity: s.you ? 1 : 0.25 }}
                      />
                    </div>
                    <b>{s.name}</b>
                    <small>{s.hint}</small>
                  </li>
                ))}
              </ol>
              <p className="onb-note">
                Each loop fades the reciter out step by step until you recite solo during clean silence gaps, then schedules spaced reviews automatically.
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="onb-form">
              <div className="onb-label">Reciter</div>
              <div className="onb-choice-grid">
                {reciters.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className={`onb-choice ${reciterId === r.id ? "selected" : ""}`}
                    onClick={() => onChangeReciter(r.id)}
                  >
                    <Headphones size={16} />
                    <span>{r.name}</span>
                    {reciterId === r.id && <Check size={15} className="onb-check" />}
                  </button>
                ))}
              </div>

              <div className="onb-label">Preferred chunk size</div>
              <div className="onb-chunk-grid">
                {CHUNK_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`onb-chunk ${chunkSize === opt.id ? "selected" : ""}`}
                    onClick={() => onChangeChunkSize(opt.id)}
                  >
                    <b>{opt.shortLabel}</b>
                    <small>{opt.ayatHint}</small>
                  </button>
                ))}
              </div>

              <label className="onb-toggle">
                <input
                  type="checkbox"
                  checked={bridgeNext}
                  onChange={(e) => onChangeBridgeNext(e.target.checked)}
                />
                <span>
                  <b>Bridge next ayah (Rabt overlap)</b>
                  <small>Overlap consecutive chunks by 1 ayah so verses chain seamlessly</small>
                </span>
              </label>
            </div>
          )}

          {step === 2 && (
            <div className="onb-presets">
              <button
                type="button"
                className="onb-preset primary-preset"
                onClick={() => onComplete("my30")}
              >
                <div className="onb-preset-icon">
                  <BookOpen size={20} />
                </div>
                <div>
                  <b>Start with My 30 Surahs</b>
                  <small>Pre-loaded 30-surah memorization tracker (44.5% of Quran pages) starting at Surah Al-Jinn</small>
                </div>
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                className="onb-preset"
                onClick={() => onComplete("juz-amma")}
              >
                <div className="onb-preset-icon alt">
                  <Link2 size={20} />
                </div>
                <div>
                  <b>Start Fresh (Juz Amma / All 114)</b>
                  <small>Begin with Juz Amma (Surah An-Naba) and browse all 114 surahs in the Library</small>
                </div>
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </div>

        <div className="modal-foot">
          {step > 0 ? (
            <button type="button" className="outline" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} /> Back
            </button>
          ) : (
            <span />
          )}
          {step < 2 && (
            <button type="button" className="primary modal-next" onClick={() => setStep(step + 1)}>
              Continue <ArrowRight size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface PrivacyProps {
  open: boolean;
  onClose: () => void;
}

export function PrivacyModal({ open, onClose }: PrivacyProps) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Privacy Policy and Audio Attribution">
      <div className="modal-sheet privacy-sheet">
        <div className="privacy-head">
          <div className="privacy-title">
            <ShieldCheck size={20} />
            <h2>Privacy &amp; Audio Attribution</h2>
          </div>
          <button className="icon-close" onClick={onClose} aria-label="Close privacy dialog">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body privacy-body">
          <section>
            <h3>Local-First Privacy</h3>
            <p>
              HifzLoop stores your memorization progress, review schedule, playback preferences, and downloaded surah audio locally on your device using browser/app storage.
            </p>
            <ul>
              <li>No ads, no third-party ad SDKs, and no cross-app tracking.</li>
              <li>No account is required to memorize or use offline downloads.</li>
              <li>You can export or delete your entire progress file anytime from Settings.</li>
            </ul>
          </section>
          <section>
            <h3>Audio &amp; Quran Text Attribution</h3>
            <p>
              Quran audio recitations and ayah-level timing alignments are provided via the{" "}
              <strong>MP3Quran.net API</strong>. Featured reciters:
            </p>
            <ul>
              <li><strong>Islam Sobhi</strong> — Murattal recitation</li>
              <li><strong>Ahmad Al-Nufais</strong> — Murattal recitation</li>
            </ul>
            <p>
              Uthmani Arabic script and Sahih International English translation are sourced via{" "}
              <strong>AlQuran.cloud</strong>.
            </p>
          </section>
          <section>
            <h3>Contact &amp; Support</h3>
            <p>
              Questions, reciter requests, or App Store support enquiries: <strong>support@hifzloop.app</strong>.
            </p>
          </section>
        </div>
        <div className="modal-foot">
          <span />
          <button type="button" className="primary modal-next" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
