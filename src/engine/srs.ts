export type Status='new'|'learning'|'review'|'mastered';
export interface ChunkState {status:Status;ease:number;intervalDays:number;reps:number;lastReviewedAt:string|null;nextReviewAt:string|null}
export interface Progress {chunks:Record<string,ChunkState>;stages:Record<string,string>}
export const emptyProgress=():Progress=>({chunks:{},stages:{}});
export function readProgress():Progress{try{const p=JSON.parse(localStorage.getItem('hifz-progress')||'null');return p&&p.chunks&&p.stages?p:emptyProgress()}catch{return emptyProgress()}}
export function saveProgress(p:Progress){localStorage.setItem('hifz-progress',JSON.stringify(p))}
export function promote(old?:ChunkState):ChunkState{const reps=(old?.reps||0)+1;const days=[1,3,7,14,30][Math.min(reps-1,4)];const now=new Date();return {status:reps===1?'learning':reps===2?'review':'mastered',ease:old?.ease||2.5,intervalDays:days,reps,lastReviewedAt:now.toISOString(),nextReviewAt:new Date(now.getTime()+days*86400000).toISOString()}}
export function learning(old?:ChunkState):ChunkState{return {...(old||{ease:2.5,intervalDays:0,reps:0,lastReviewedAt:null,nextReviewAt:null}),status:'learning'}}
