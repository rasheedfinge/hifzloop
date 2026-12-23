#!/usr/bin/env python3
"""Build a chaptered, hands-free Quran memorization drill with ffmpeg."""
import argparse, json, subprocess, tempfile, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def run(args): subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--surah',type=int,default=72);p.add_argument('--reciter',default='253');p.add_argument('--audio');p.add_argument('--preset',choices=['standard','quick','deep'],default='standard');p.add_argument('--pause-multiplier',type=float,default=1.2);p.add_argument('--output',default=str(ROOT/'output/072 - Al-Jinn - Hifz Drill (Islam Sobhi).mp3'));a=p.parse_args()
 if a.pause_multiplier<=0:p.error('pause multiplier must be positive')
 catalog=json.loads((ROOT/'public/data/catalog.json').read_text());surah=next(s for s in catalog['suwar'] if s['id']==a.surah);rec=next(r for r in catalog['reciters'] if r['id']==a.reciter);data=json.loads((ROOT/f'public/data/surah-{a.surah:03}.json').read_text());ts=data['timings'][a.reciter]
 chunks=[];i=0
 while i<len(ts):
  j=i
  if ts[i]['end_ms']-ts[i]['start_ms']<18000:
   while j+1<len(ts) and j-i<3 and ts[j+1]['end_ms']-ts[i]['start_ms']<=25000:j+=1
  end=min(ts[j]['end_ms']+120,ts[j+1]['start_ms'] if j+1<len(ts) else float('inf'));chunks.append((i,j,ts[i]['start_ms']/1000,end/1000));i=j+1
 counts={'standard':[3,2,2,1,2],'quick':[1,0,1,1,1],'deep':[5,3,3,2,3]}[a.preset]
 with tempfile.TemporaryDirectory() as tmp:
  tmp=Path(tmp);audio=Path(a.audio) if a.audio else tmp/'source.mp3'
  if not a.audio:urllib.request.urlretrieve(f"{rec['server']}{a.surah:03}.mp3",audio)
  # Decode once, then compose all slices and generated cues in a single filter graph.
  filters=[];segments=[];chapters=[];elapsed=0.0
  def clip(start,end):
   nonlocal elapsed
   label=f's{len(segments)}';filters.append(f'[0:a]atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS,aresample=22050,aformat=sample_fmts=fltp:channel_layouts=mono[{label}]');segments.append(f'[{label}]');elapsed+=end-start
  def silence(duration):
   nonlocal elapsed
   label=f's{len(segments)}';filters.append(f'anullsrc=r=22050:cl=mono,atrim=duration={duration:.3f},asetpts=PTS-STARTPTS[{label}]');segments.append(f'[{label}]');elapsed+=duration
  def chime():
   nonlocal elapsed
   label=f's{len(segments)}';filters.append(f'sine=frequency=660:sample_rate=22050:duration=0.35,volume=0.12,afade=t=out:st=0.05:d=0.3[{label}]');segments.append(f'[{label}]');elapsed+=.35
  for ci,(i,j,start,end) in enumerate(chunks):
   begin=elapsed
   for stage,count in enumerate(counts):
    if not count:continue
    chime()
    for _ in range(count):
     if stage in (0,1):clip(start,end)
     elif stage==2:
      for k in range(i,j+1):
       s=ts[k]['start_ms']/1000;e=min((ts[k]['end_ms']+120)/1000,ts[k+1]['start_ms']/1000 if k+1<len(ts) else end);clip(s,e);chime();silence((e-s)*a.pause_multiplier)
     elif stage==3:chime();silence((end-start)*a.pause_multiplier)
     else:clip(chunks[ci-1][2] if ci else start,end)
   chapters.append((begin,elapsed,ts[i]['ayah'],ts[j]['ayah']))
  filters.append(''.join(segments)+f'concat=n={len(segments)}:v=0:a=1[out]');graph=tmp/'filter.txt';graph.write_text(';\n'.join(filters));meta=tmp/'metadata.txt';meta.write_text(';FFMETADATA1\n'+f"title={surah['englishName']} - Hifz Drill\nartist={rec['name']}\nalbum=HifzLoop Drills\n"+''.join(f'[CHAPTER]\nTIMEBASE=1/1000\nSTART={round(s*1000)}\nEND={round(e*1000)}\ntitle=Chunk {i+1}: Ayah {x}–{y}\n' for i,(s,e,x,y) in enumerate(chapters)))
  out=Path(a.output);out.parent.mkdir(parents=True,exist_ok=True)
  run(['ffmpeg','-y','-v','error','-i',str(audio),'-i',str(meta),'-filter_complex_script',str(graph),'-map','[out]','-map_metadata','1','-map_chapters','1','-c:a','libmp3lame','-b:a','64k','-id3v2_version','3',str(out)])
  print(f'Generated {out} with {len(chapters)} chapters ({elapsed/60:.1f} minutes)')
if __name__=='__main__':main()
