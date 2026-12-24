export interface Ayah {number:number;arabic:string;english:string;page:number;juz:number}
export interface Timing {ayah:number;start_ms:number;end_ms:number}
export interface SurahData {surahId:number;ayahs:Ayah[];timings:Record<string,Timing[]>}
export interface Surah {id:number;arabicName:string;englishName:string;englishTranslation:string;numberOfAyahs:number;startPage:number;endPage:number;pages:number;inPlaylist:boolean;reciters:Record<string,boolean>}
export interface Reciter {
  id:string;key:string;name:string;server:string;
  arabicName?:string;rewaya?:string;riwayah?:string;style?:string;
  /** Short label distinguishing another recording of the same reciter (e.g. "Mujawwad", "Warsh 'an Nafi'"). */
  variant?:string|null;hafs?:boolean;surahTotal?:number;
  /** "all" or a comma-separated list of surah ids whose ayah timings line up with the Hafs text. */
  availableSurahs?:'all'|string|number[];
}
export interface Catalog {totalQuranAyahs:number;totalQuranPages:number;playlistSurahIds:number[];suwar:Surah[];reciters:Reciter[]}

const base=import.meta.env.BASE_URL;
export const TIMING_CACHE='hifz-timings-v1';
export const timingApiUrl=(reciterId:string,surah:number)=>`https://www.mp3quran.net/api/v3/ayat_timing?surah=${surah}&read=${reciterId}`;
const textApiUrl=(surah:number)=>`https://api.alquran.cloud/v1/surah/${surah}/editions/quran-uthmani,en.sahih`;

export class TimingUnavailableError extends Error {}

async function json(url:string){const r=await fetch(url);if(!r.ok)throw new Error(`Could not load ${url} (${r.status})`);return r.json()}
export const loadCatalog=():Promise<Catalog>=>json(`${base}data/catalog.json`);
export const audioUrl=(reciter:Reciter,id:number)=>`${reciter.server}${String(id).padStart(3,'0')}.mp3`;

export function reciterHasSurah(reciter:Reciter|undefined,surah:Surah):boolean{
  if(!reciter)return true;
  const a=reciter.availableSurahs;
  if(a==='all')return true;
  if(typeof a==='string')return a.split(',').includes(String(surah.id));
  if(Array.isArray(a))return a.includes(surah.id);
  return surah.reciters[reciter.key]!==false;
}
export const reciterLabel=(r:Reciter|undefined)=>!r?'Reciter':r.variant?`${r.name} · ${r.variant}`:r.name;

/** Convert MP3Quran timing rows (start_time/end_time, optional ayah 0 = opening Basmala/Isti'adha) into per-ayah windows. */
export function normalizeTimings(payload:unknown,ayahCount:number):Timing[]{
  const p=payload as any;
  const raw:any[]=Array.isArray(p)?p:Array.isArray(p?.ayat_timings)?p.ayat_timings:Array.isArray(p?.ayat)?p.ayat:Array.isArray(p?.data)?p.data:[];
  const rows=raw.map((x:any)=>({ayah:Number(x.ayah??x.aya??x.aya_no),start_ms:Number(x.start_ms??x.start_time??x.start),end_ms:Number(x.end_ms??x.end_time??x.end)}))
    .filter(t=>Number.isFinite(t.ayah)&&Number.isFinite(t.start_ms)&&Number.isFinite(t.end_ms));
  const opening=rows.filter(t=>t.ayah===0);
  const out=rows.filter(t=>t.ayah>=1).sort((a,b)=>a.ayah-b.ayah).map(t=>({...t}));
  if(opening.length&&out.length&&out[0].ayah===1){
    // Fold the opening Basmala into ayah 1 so chunk ids and ayah highlights stay aligned.
    out[0].start_ms=Math.min(out[0].start_ms,...opening.map(t=>t.start_ms));
  }
  const aligned=out.length===ayahCount&&out.every((t,i)=>t.ayah===i+1)&&out.every((t,i)=>i===0||t.start_ms>=out[i-1].start_ms);
  if(!aligned)throw new TimingUnavailableError('Timing data is unavailable for this reciter and surah.');
  return out;
}

async function openCache(name:string){try{return await caches.open(name)}catch{return null}}

async function cachedJson(url:string){
  const cache=await openCache(TIMING_CACHE);
  const hit=cache?await cache.match(url):undefined;
  if(hit){try{return await hit.json()}catch{/* corrupt entry, refetch */}}
  let r:Response;
  try{r=await fetch(url)}catch{throw new Error(navigator.onLine===false?'You are offline and this reciter’s timings for this surah are not saved yet. Download it in Settings while online.':'Could not reach the timing service. Check your connection and try again.')}
  if(!r.ok)throw new TimingUnavailableError('Timing data is unavailable for this reciter and surah.');
  const text=await r.text();
  if(cache){try{await cache.put(url,new Response(text,{headers:{'Content-Type':'application/json'}}))}catch{/* quota */}}
  return JSON.parse(text);
}

export async function fetchRemoteTimings(surah:number,reciterId:string,ayahCount:number):Promise<Timing[]>{
  return normalizeTimings(await cachedJson(timingApiUrl(reciterId,surah)),ayahCount);
}

const bundled=new Map<number,Promise<SurahData>>();
function loadBundled(id:number){
  let p=bundled.get(id);
  if(!p){p=json(`${base}data/surah-${String(id).padStart(3,'0')}.json`);bundled.set(id,p);p.catch(()=>bundled.delete(id))}
  return p;
}

const textMemo=new Map<number,Ayah[]>();
async function loadText(id:number):Promise<Ayah[]>{
  const memo=textMemo.get(id);if(memo)return memo;
  const editions=(await cachedJson(textApiUrl(id))).data;
  const ayahs:Ayah[]=editions[0].ayahs.map((a:any,i:number)=>({number:a.numberInSurah,arabic:a.text,english:editions[1].ayahs[i].text,page:a.page,juz:a.juz}));
  textMemo.set(id,ayahs);
  return ayahs;
}

/**
 * Loads surah text + the selected reciter's ayah timings.
 * Pre-bundled timings (Islam Sobhi 253, Ahmad Al-Nufais 259 on the 30 playlist surahs) load instantly from local JSON;
 * every other reciter/surah is fetched on demand from MP3Quran and cached for offline use.
 */
export async function loadSurah(id:number,reciter:string,playlist:boolean):Promise<SurahData>{
  if(playlist){
    const local=await loadBundled(id);
    if(local.timings[reciter]?.length)return local;
    const timings=await fetchRemoteTimings(id,reciter,local.ayahs.length);
    return {...local,timings:{...local.timings,[reciter]:timings}};
  }
  const ayahs=await loadText(id);
  const timings=await fetchRemoteTimings(id,reciter,ayahs.length);
  return {surahId:id,ayahs,timings:{[reciter]:timings}};
}

/** Make sure a surah's timings (and text, for non-playlist surahs) are cached so the download works offline. */
export async function cacheSurahForOffline(id:number,reciter:string,playlist:boolean){
  await loadSurah(id,reciter,playlist);
}

export async function removeCachedTiming(id:number,reciter:string){
  const cache=await openCache(TIMING_CACHE);
  if(cache)await cache.delete(timingApiUrl(reciter,id));
}
