export const W = 1280;
export const H = 720;
export const SAVE_KEY = 'pasar-pasang-save-v1';

export const DISTRICTS = [
  { id:0, name:'Spice Row',       w:15, h:11, seed:101, parTime:75,  parStrokes:260, tokens:1, wardens:1, palette:['#e4572e','#f2a541','#ffd166'], water:'#0e5a66', sky:'#f7a65c', desc:'Turmeric stalls & cinnamon boats' },
  { id:1, name:'Lantern Wharf',   w:17, h:13, seed:202, parTime:95,  parStrokes:320, tokens:2, wardens:1, palette:['#ef476f','#ffd166','#06d6a0'], water:'#0c5468', sky:'#f28b82', desc:'Paper lanterns over quiet canals' },
  { id:2, name:'Batik Bend',      w:19, h:15, seed:303, parTime:120, parStrokes:400, tokens:2, wardens:2, palette:['#4361ee','#f72585','#4cc9f0'], water:'#0a4f5e', sky:'#ef8354', desc:'Indigo cloth awnings, tight bends' },
  { id:3, name:'Fishmarket Steps',w:21, h:15, seed:404, parTime:135, parStrokes:450, tokens:3, wardens:2, palette:['#118ab2','#ffd166','#ef476f'], water:'#0d5c5a', sky:'#e76f51', desc:'Ice, silver fish & slippery steps' },
  { id:4, name:'Coconut Canal',   w:23, h:17, seed:505, parTime:160, parStrokes:540, tokens:3, wardens:3, palette:['#06d6a0','#ffd166','#e4572e'], water:'#0b5e50', sky:'#f4a261', desc:'Palm shade, long green canals' },
  { id:5, name:'Silk Arcade',     w:27, h:19, seed:606, parTime:195, parStrokes:680, tokens:4, wardens:3, palette:['#7209b7','#f72585','#ffd166'], water:'#0c4a63', sky:'#b56576', desc:'Silk-draped arcades, maze of cloth' },
  { id:6, name:'Harbour Gate',    w:31, h:21, seed:707, parTime:240, parStrokes:850, tokens:4, wardens:4, palette:['#ffd166','#ef476f','#118ab2'], water:'#0a4356', sky:'#f28482', desc:'The great gate — all tokens required' },
];

export const DIFFICULTIES = {
  Calm:  { label:'Calm',  wardenMul:0.7, tideMul:0.75, hearts:3, visionMul:0.85 },
  Brisk: { label:'Brisk', wardenMul:1.0, tideMul:1.0,  hearts:3, visionMul:1.0 },
  Storm: { label:'Storm', wardenMul:1.45,tideMul:1.45, hearts:2, visionMul:1.2 },
};

export const MODES = [
  { id:'campaign', label:'Campaign' },
  { id:'daily',    label:'Daily Seed' },
  { id:'endless',  label:'Endless Tide' },
];

export const WEATHERS = ['clear','drizzle','fog'];

export const ACHIEVEMENTS = [
  { id:'first-gate',   label:'First Gate',      desc:'Reach a harbour gate' },
  { id:'pearl-diver',  label:'Pearl Diver',     desc:'Collect 15 pearls in a run' },
  { id:'chart-master', label:'Chart Master',    desc:'Ink 100% of the cloth chart' },
  { id:'tide-rider',   label:'Tide Rider',      desc:'Ride a flooded channel current' },
  { id:'ghost-beater', label:'Ghost Beater',    desc:'Beat your best ghost time' },
  { id:'untouched',    label:'Untouched',       desc:'Finish without losing a lantern-heart' },
  { id:'token-hoarder',label:'Token Hoarder',   desc:'Open every stall-gate in a district' },
  { id:'survivor',     label:'Endless Survivor',desc:'Score 500 in Endless Tide' },
];
