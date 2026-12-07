// Each column is an eighth note. A dash sustains a pitch and a dot is a rest.
// The d/k accents drive both the audible drum part and the expression targets.
const scores=[
  {title:'欢乐颂',bpm:104,tone:'triangle',holds:[[28,32,0],[60,64,1]],bass:[48,43,48,43,48,43,48,48],bars:[
    ['E4 - E4 - F4 - G4 -','d...k...'],
    ['G4 - F4 - E4 - D4 -','d...k...'],
    ['C4 - C4 - D4 - E4 -','d.k.d.k.'],
    ['E4 - - D4 D4 - - -','d..kd...'],
    ['E4 - E4 - F4 - G4 -','d...k...'],
    ['G4 - F4 - E4 - D4 -','d.k.d.k.'],
    ['C4 - C4 - D4 - E4 -','d.k.d.k.'],
    ['D4 - - C4 C4 - - -','d..kd...']
  ]},
  {title:'康康舞曲',bpm:132,tone:'square',holds:[[0,4,0],[48,54,5],[60,64,1]],bass:[48,43,48,43,48,43,43,48],bars:[
    ['C5 - - - - - - -','d...k...'],
    ['D5 - F5 - E5 - D5 -','d.k.d.k.'],
    ['G5 - G5 - G5 - - -','d.k.d...'],
    ['A5 - F5 - G5 - E5 -','d.k.d.k.'],
    ['D5 - D5 - D5 - - -','d...k...'],
    ['F5 - E5 - D5 - C5 -','d.k.d.k.'],
    ['C6 B5 A5 G5 F5 E5 D5 C5','dkd.dkd.'],
    ['G4 - B4 - C5 - - -','d...d...']
  ]},
  {title:'命运交响曲',bpm:108,tone:'sawtooth',holds:[[1,4,0],[17,20,1],[36,38,5],[52,54,0],[56,64,1]],bass:[48,48,43,43,48,44,43,48],bars:[
    ['. G4 G4 G4 Eb4 - - -','.dkdk...'],
    ['- - - - . . . .','........'],
    ['. F4 F4 F4 D4 - - -','.dkdk...'],
    ['- - - - . . . .','........'],
    ['. G4 G4 G4 Eb4 - Bb4 -','.dkdk.k.'],
    ['Ab4 - G4 - F4 - Eb4 -','d.k.d.k.'],
    ['. F4 F4 F4 D4 - G4 -','.dkdk.k.'],
    ['C4 - - - - - - -','d.......']
  ]},
  {title:'小星星',bpm:100,tone:'triangle',holds:[[12,16,0],[28,32,1],[44,48,5],[60,64,0],[76,80,1],[92,96,0]],
    bass:[48,41,41,43,48,43,48,43,48,41,41,48],bars:[
      ['C4 - C4 - G4 - G4 -','d...k...'],['A4 - A4 - G4 - - -','d.k.d...'],
      ['F4 - F4 - E4 - E4 -','d...k...'],['D4 - D4 - C4 - - -','d.k.d...'],
      ['G4 - G4 - F4 - F4 -','d...k...'],['E4 - E4 - D4 - - -','d.k.d...'],
      ['G4 - G4 - F4 - F4 -','d...k...'],['E4 - E4 - D4 - - -','d.k.d...'],
      ['C4 - C4 - G4 - G4 -','d...k...'],['A4 - A4 - G4 - - -','d.k.d...'],
      ['F4 - F4 - E4 - E4 -','d...k...'],['D4 - D4 - C4 - - -','d.k.d...']
  ]}
];
const pitches={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
// The default song opens with two alternating faces, then introduces one pair per phrase.
const patterns=[[0,1,0,1,2,3,2,3,0,4,1,5,2,3,0,1],[4,0,3,1,5,2,0,1],[2,4,3,0,1,5,4,0],[0,1,0,1,5,0,1,5]];
export const songs=scores.map((song,index)=>{
  const accents=[],melody=[],beat=60000/song.bpm;
  const keys=song.bars.flatMap(([line])=>line.split(' '));
  keys.forEach((key,i)=>{
      if(key==='-'||key==='.')return;
      let length=1;while(keys[i+length]==='-')length++;
      const midi=12*(Number(key.at(-1))+1)+pitches[key[0]]-(key.includes('b')?1:0);
      melody.push({step:i,midi,length});
  });
  song.bars.forEach(([,drums],bar)=>{
    [...drums].forEach((drum,i)=>{
      if(drum==='.')return;
      const step=bar*8+i;
      accents.push({atMs:step*beat/2,step,drum});
    });
  });
  const pattern=patterns[index];
  // Keep every audible drum stroke; a hold consumes the gestures through its tail.
  const chart=accents.flatMap((accent,i)=>{
    const hold=song.holds.find(([from,to])=>accent.step>=from&&accent.step<=to);
    if(hold&&accent.step!==hold[0])return [];
    return [{...accent,move:hold?hold[2]:pattern[i%pattern.length],durationMs:hold?(hold[1]-hold[0])*beat/2:0}];
  });
  return {...song,accents,chart,melody,beat};
});
function voice(ctx,out,at,hz,length,type,gain,endHz=hz,sustain=false){
  const osc=ctx.createOscillator(),amp=ctx.createGain();
  osc.type=type;osc.frequency.setValueAtTime(hz,at);
  if(endHz!==hz)osc.frequency.exponentialRampToValueAtTime(endHz,at+length);
  amp.gain.setValueAtTime(.0001,at);amp.gain.exponentialRampToValueAtTime(gain,at+.008);
  if(sustain)amp.gain.exponentialRampToValueAtTime(gain*.54,at+length-.038);
  amp.gain.exponentialRampToValueAtTime(.0001,at+length);
  osc.connect(amp).connect(out);osc.start(at);osc.stop(at+length+.01);
  osc.onended=()=>{osc.disconnect();amp.disconnect();};
}
export function playSong(ctx,song,firstBeat,muted){
  const bus=ctx.createGain();bus.gain.value=muted?0:1;bus.connect(ctx.destination);
  const half=song.beat/2000,hz=m=>440*2**((m-69)/12);
  for(let i=-4;i<0;i++)voice(ctx,bus,firstBeat+i*half*2,480,.055,'triangle',.12,180);
  for(const event of song.melody){
    const pitch=hz(event.midi);
    voice(ctx,bus,firstBeat+event.step*half,pitch,event.length*half-.012,song.tone,song.tone==='triangle'?.16:.075,pitch,true);
  }
  for(const {atMs,drum} of song.accents){
    const deep=drum==='d';
    voice(ctx,bus,firstBeat+atMs/1000,deep?170:650,deep?.19:.09,deep?'sine':'triangle',deep?.35:.18,deep?43:180);
  }
  song.bars.forEach(([,drums],bar)=>{
    if(!drums.includes('d')&&!drums.includes('k'))return;
    voice(ctx,bus,firstBeat+bar*8*half,hz(song.bass[bar]),half*2.7,'triangle',.12);
  });
  return bus;
}
