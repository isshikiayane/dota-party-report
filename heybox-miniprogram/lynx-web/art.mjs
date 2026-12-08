import fs from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const tokens = JSON.parse(fs.readFileSync(new URL('../../design/tokens.json', import.meta.url), 'utf8'));
const emblem = 'M210 160 L480 130 L505 425 L225 451 Z M246 194 L459 393 L432 399 L247 228 Z M279 181 L434 160 L454 310 Z M250 290 L389 418 L253 427 Z';

export function ancient(seed = 721, mode = 'dark') {
  let state = seed >>> 0;
  const random = () => ((state = (Math.imul(state,1664525)+1013904223)>>>0) / 4294967296);
  const color = key => tokens.color[key][mode];
  const contours = [];
  // The same phase field shapes every contour, keeping the strata continuous.
  const phases = Array.from({length:4},()=>random()*Math.PI*2);
  for(let layer=0;layer<48;layer++) {
    const points=[];
    for(let i=0;i<=150;i++) {
      const a=i/150*Math.PI*2;
      const radius=160+layer*5+Math.sin(a*3+phases[0])*18+Math.sin(a*7+phases[1])*6+Math.sin(a*11+phases[2])*3;
      const x=360+Math.cos(a)*radius, y=310+Math.sin(a)*radius*.7;
      points.push(`${i?'L':'M'}${x.toFixed(2)} ${y.toFixed(2)}`);
    }
    contours.push(`<path d="${points.join(' ')}Z" fill="none" stroke="${color('--accent')}" stroke-opacity="${layer%6===0?.21:.075}" stroke-width="${layer%6===0?1.2:.7}"/>`);
  }
  const grain=[];
  for(let i=0;i<1600;i++) {
    const x=200+random()*320,y=120+random()*340;
    grain.push(`<path d="M${x.toFixed(1)} ${y.toFixed(1)}l${(random()*12).toFixed(1)} ${(random()*3).toFixed(1)}" stroke="${i%3?color('--canvas'):color('--accent')}" opacity="${(random()*.22).toFixed(2)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 620"><defs><linearGradient id="stone" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color('--negative')}"/><stop offset=".28" stop-color="${color('--action')}"/><stop offset="1" stop-color="${color('--loss-surface')}"/></linearGradient><radialGradient id="fade"><stop offset=".45" stop-color="white"/><stop offset="1" stop-color="black"/></radialGradient><mask id="edges"><rect width="720" height="620" fill="url(#fade)"/></mask><clipPath id="carving"><path fill-rule="evenodd" d="${emblem}"/></clipPath></defs><g mask="url(#edges)">${contours.join('')}</g><g transform="rotate(-8 360 310)"><path d="${emblem}" transform="translate(0 18)" fill="${color('--web-surface')}" fill-rule="evenodd" stroke="${color('--line')}" stroke-width="2"/><path d="${emblem}" fill="url(#stone)" fill-rule="evenodd" stroke="${color('--negative')}" stroke-opacity=".55" stroke-width="1.2"/><g clip-path="url(#carving)">${grain.join('')}<path d="M260 155L290 237 278 256 318 290M459 366L426 354 420 325 395 300M242 390L275 375 294 380" fill="none" stroke="${color('--web-canvas')}" stroke-width="2"/></g></g><g fill="${color('--accent')}" opacity=".5">${Array.from({length:38},()=>`<circle cx="${(120+random()*480).toFixed(1)}" cy="${(80+random()*460).toFixed(1)}" r="${(.4+random()).toFixed(1)}"/>`).join('')}</g></svg>`;
}

if(process.argv[1] === fileURLToPath(import.meta.url)) {
  assert.equal(ancient(721),ancient(721));
  assert.notEqual(ancient(721),ancient(722));
  const out=new URL('./public/art/',import.meta.url); fs.mkdirSync(out,{recursive:true});
  for(const mode of ['dark','light']) fs.writeFileSync(new URL(`ancient-${mode}.svg`,out),ancient(721,mode));
  fs.writeFileSync(new URL('sigil.svg',out),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="200 120 320 340"><path fill="${tokens.color['--action'].dark}" fill-rule="evenodd" d="${emblem}"/></svg>`);
  console.log('Generated seeded artwork; reproducibility checks passed.');
}
