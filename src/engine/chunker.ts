import type {Ayah,Timing} from './dataLoader';
export interface Chunk {index:number;id:string;startAyah:number;endAyah:number;startMs:number;endMs:number;durationMs:number;ayahs:Ayah[]}
export function chunkSurah(id:number,timings:Timing[],ayahs:Ayah[]):Chunk[]{
 const result:Chunk[]=[];let i=0;
 while(i<timings.length){const start=i;let end=i;const first=timings[i];if(first.end_ms-first.start_ms<18000){while(end+1<timings.length&&end-start<3&&timings[end+1].end_ms-first.start_ms<=25000)end++}const last=timings[end];const padded=Math.min(last.end_ms+120,timings[end+1]?.start_ms??Infinity);result.push({index:result.length,id:`${id}:${first.ayah}-${last.ayah}`,startAyah:first.ayah,endAyah:last.ayah,startMs:first.start_ms,endMs:padded,durationMs:padded-first.start_ms,ayahs:ayahs.filter(a=>a.number>=first.ayah&&a.number<=last.ayah)});i=end+1}return result;
}
