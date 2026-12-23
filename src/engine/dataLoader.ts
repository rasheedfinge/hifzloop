export interface Ayah {number:number;arabic:string;english:string;page:number;juz:number}
export interface Timing {ayah:number;start_ms:number;end_ms:number}
export interface SurahData {surahId:number;ayahs:Ayah[];timings:Record<string,Timing[]>}
export interface Surah {id:number;arabicName:string;englishName:string;englishTranslation:string;numberOfAyahs:number;startPage:number;endPage:number;pages:number;inPlaylist:boolean;reciters:Record<string,boolean>}
export interface Reciter {id:string;key:string;name:string;server:string}
export interface Catalog {totalQuranAyahs:number;totalQuranPages:number;playlistSurahIds:number[];suwar:Surah[];reciters:Reciter[]}
const base=import.meta.env.BASE_URL;
async function json(url:string){const r=await fetch(url);if(!r.ok)throw new Error(`Could not load ${url} (${r.status})`);return r.json()}
export const loadCatalog=():Promise<Catalog>=>json(`${base}data/catalog.json`);
export async function loadSurah(id:number,reciter:string,playlist:boolean):Promise<SurahData>{
 if(playlist)return json(`${base}data/surah-${String(id).padStart(3,'0')}.json`);
 const [text,times]=await Promise.all([json(`https://api.alquran.cloud/v1/surah/${id}/editions/quran-uthmani,en.sahih`),json(`https://www.mp3quran.net/api/v3/ayat_timing?surah=${id}&read=${reciter}`)]);
 const editions=text.data; const raw=times.ayat_timings || times.ayat || times.data || [];
 const timings=(Array.isArray(raw)?raw:Object.values(raw)).map((x:any)=>({ayah:Number(x.ayah??x.aya??x.aya_no),start_ms:Number(x.start_ms??x.start_time??x.start),end_ms:Number(x.end_ms??x.end_time??x.end)}));
 if(!timings.length||timings.some((t:Timing)=>!Number.isFinite(t.start_ms)||!Number.isFinite(t.end_ms)))throw new Error('Timing data is unavailable for this reciter and surah.');
 return {surahId:id,ayahs:editions[0].ayahs.map((a:any,i:number)=>({number:a.numberInSurah,arabic:a.text,english:editions[1].ayahs[i].text,page:a.page,juz:a.juz})),timings:{[reciter]:timings}};
}
export const audioUrl=(reciter:Reciter,id:number)=>`${reciter.server}${String(id).padStart(3,'0')}.mp3`;
