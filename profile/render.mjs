import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const sharpModule = await import('sharp').catch(() => null);
const sharp = sharpModule?.default;
const simpleIcons = await import('simple-icons').catch(() => ({}));

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const dataPath = join(here, 'data/github.json');
let live = null;
try { live = JSON.parse(await readFile(dataPath, 'utf8')); } catch {}
const sample = !live;
const stats = live?.stats ?? config.sampleData.stats;
const languages = live?.languages?.length ? live.languages.slice(0,5).map(x=>({...x,color:x.color||'#888888'})) : config.sampleData.languages;
const streak = live?.streak ?? config.sampleData.streak;
const contributions = live?.contributions?.days ?? makeSampleDays();
const repos = config.projects;
const themes = {
  light: { bg:'#FBF3EC', border:'#EAD3CC', text:'#1E0B0C', muted:'#7A5E5A', squares:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10'], accent:'#E1141A' },
  dark: { bg:'#140A0B', border:'#2E1A1C', text:'#FBF3EC', muted:'#A98F8B', squares:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E'], accent:'#FF5A5E' }
};
const W = 1280, HALF = 630;
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const sampleLabel = t => sample ? `<text x="${t==='full'?1240:590}" y="34" text-anchor="end" class="sample">SAMPLE DATA</text>` : '';
const css = (t, fontData='') => `<style>${fontData?`@font-face{font-family:JetBrains;src:url(data:font/ttf;base64,${fontData}) format('truetype');font-weight:400}`:''}
*{box-sizing:border-box}text{font-family:JetBrains,'DejaVu Sans Mono',monospace;fill:${t.text}}.muted{fill:${t.muted}}.sample{font-size:12px;letter-spacing:1.2px;fill:${t.muted}}.title{font-size:18px;font-weight:700;letter-spacing:1px}.small{font-size:13px}.tiny{font-size:10px}.mono{font-family:JetBrains,'DejaVu Sans Mono',monospace}
@keyframes draw{from{stroke-dashoffset:240}to{stroke-dashoffset:0}}@keyframes pop{0%,8%{opacity:0;transform:scale(.25)}14%,78%{opacity:1;transform:scale(1)}88%,100%{opacity:0;transform:scale(.25)}}@keyframes sweep{0%,14%{transform:translateX(-300px);opacity:0}25%,75%{opacity:.55}86%,100%{transform:translateX(1500px);opacity:0}}@keyframes flip{0%,10%{opacity:0;transform:rotateY(90deg)}20%,78%{opacity:1;transform:rotateY(0)}90%,100%{opacity:0;transform:rotateY(-90deg)}}@keyframes drop{0%,8%{opacity:0;transform:translateY(-30px)}20%,78%{opacity:1;transform:translateY(0)}90%,100%{opacity:0;transform:translateY(30px)}}.pop{transform-box:fill-box;transform-origin:center;animation:pop 12s infinite both}.flip{transform-box:fill-box;transform-origin:center;animation:flip 12s infinite both}.drop{animation:drop 12s infinite both}.sweep{animation:sweep 12s infinite linear;pointer-events:none}.branch{stroke-dasharray:4 7;stroke-dashoffset:240;animation:draw 12s infinite both}@media(prefers-reduced-motion:reduce){.pop,.flip,.drop,.sweep{animation:none!important;opacity:1!important;transform:none!important}}</style>`;
const base = (w,h,t,content,fontData='') => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${css(t,fontData)}<clipPath id="card"><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="18"/></clipPath></defs><rect x="1" y="1" width="${w-2}" height="${h-2}" rx="18" fill="${t.bg}" stroke="${t.border}" stroke-width="2"/><g clip-path="url(#card)">${content}</g></svg>`;
const rect = (x,y,s,fill,rx=3,cls='',delay=0) => `<rect class="${cls}" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${s}" height="${s}" rx="${rx}" fill="${fill}"/>`;
const txt = (x,y,s,cls='') => `<text x="${x}" y="${y}" class="${cls}">${esc(s)}</text>`;

async function getFontData(chars) {
  const candidates=[join(root,config.font),'/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'];
  let buf;
  for(const p of candidates){try{buf=await readFile(p);break}catch{}}
  if(!buf)return '';
  try { const mod=await import('subset-font'); const fn=mod.default??mod; const subset=await fn(buf,chars); return Buffer.from(subset).toString('base64'); }
  catch { return buf.toString('base64'); }
}

async function avatarSquares() {
  const photo = resolve(here, config.photo);
  const N = config.avatar?.grid ?? 36;
  const out=[];
  try {
    await access(photo);
    if (!sharp) throw new Error('sharp is not installed in this environment');
    let img = sharp(photo).removeAlpha();
    const c = config.avatar?.crop;
    if (c) img = img.extract(c);
    const {data,info}=await img.resize(N,N,{fit:'cover',kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true});
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const i=(y*N+x)*info.channels;
      const inside=!config.avatar?.circle || ((x+.5-N/2)**2+(y+.5-N/2)**2) <= (N/2)**2;
      if(!inside) continue;
      out.push({x,y,rgb:[data[i],data[i+1],data[i+2]]});
    }
    return out;
  } catch {
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      if(((x+.5-N/2)**2+(y+.5-N/2)**2) > (N/2)**2) continue;
      out.push({x,y,rgb:[150,15,25]});
    }
    return out;
  }
}
const avatar = await avatarSquares();
function mixHex(a,b,p){const A=a.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)),B=b.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16));return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*p).toString(16).padStart(2,'0')).join('');}
function avatarPalette(t){return [t.bg,t.squares[1],mixHex(t.squares[1],t.squares[2],.5),t.squares[2],mixHex(t.squares[2],t.squares[3],.5),t.squares[3],t.squares[4]];}
let fontData = '';
function cardCharacters(key){const common='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?->_()/';if(key==='header')return `${config.name}${config.role}${config.location}${common}`;if(key==='about')return config.about.map(x=>x.message+x.date).join('')+'ABOUT GIT LOG HEAD main'+common;if(key==='stack')return config.stack.join('')+'STACK TOOLBOX'+common;if(key==='stats')return JSON.stringify(stats)+'GITHUB ACTIVITY COMMITS PULLS ISSUES STARS REPOS'+common;if(key==='languages')return languages.map(x=>x.name+x.percent).join('')+'LANGUAGES CELLS'+common;if(key==='streak')return JSON.stringify(streak)+'STREAK CONTRIBUTION YEAR TOTAL CONTRIBUTIONS CURRENT LONGEST'+common;if(key==='projectsHeading')return 'SELECTED PROJECTS REPOSITORIES FOUR BUILDS CLICK TO EXPLORE'+common;if(key.startsWith('project')){const p=config.projects[Number(key.slice(-1))-1];return `${p.name}${p.description}${p.language}${p.tags.join('')}`+common;}if(key.startsWith('link')){const l=config.links[['linkInstagram','linkGitHub','linkLinkedIn','linkEmail'].indexOf(key)];return `${l.label} LINK`+common;}return 'git push origin main Everything up-to-date'+common;}

function header(t){
  let g='';
  const AN=config.avatar?.grid??36, CELL=328/AN;
  avatar.forEach((p,i)=>{const hex='#'+p.rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');g+=rect(54+p.x*CELL,72+p.y*CELL,CELL*.9,hex,1.6,'pop',(p.x%AN)*.004+(p.y%5)*.015)});
  const glyph={A:['01110','10001','10001','11111','10001','10001','10001'],D:['11110','10001','10001','10001','10001','10001','11110'],I:['11111','00100','00100','00100','00100','00100','11111'],N:['10001','11001','10101','10011','10001','10001','10001'],S:['01111','10000','10000','01110','00001','00001','11110'],H:['10001','10001','10001','11111','10001','10001','10001'],T:['11111','00100','00100','00100','00100','00100','00100'], ' ':['00000','00000','00000','00000','00000','00000','00000'], 'a':['00000','01110','00001','01111','10001','10011','01101'], 'n':['00000','11110','10001','10001','10001','10001','10001'], ' ':['00000','00000','00000','00000','00000','00000','00000'], 's':['01111','10000','10000','01110','00001','00001','11110'], 'h':['10000','10000','10110','11001','10001','10001','10001'], ' ':['00000','00000','00000','00000','00000','00000','00000'], 't':['00100','00100','11111','00100','00100','00100','00011']};
  const name=config.name;let gx=430,gy=110,cell=10;
  for(const ch of name){const rows=glyph[ch]??glyph[ch.toUpperCase()]??glyph[' '];for(let y=0;y<7;y++)for(let x=0;x<5;x++){const on=rows[y][x]==='1';const fill=on?t.accent:(((Math.floor((gx+x*cell)/cell)+y*3)%5)>2?t.squares[0]:t.squares[1]);g+=rect(gx+x*cell,gy+y*cell,8,fill,2,on?'pop':'',on?(gx+x*cell)/180:(((gx/10+x+y*2)%7)/14));}gx+=cell*5.7;}
  g+=`<rect class="sweep" x="420" y="94" width="170" height="120" fill="url(#shine)" opacity=".4"/>`;
  g+=`<defs><linearGradient id="shine"><stop stop-color="${t.bg}"/><stop offset=".5" stop-color="${t.accent}" stop-opacity=".55"/><stop offset="1" stop-color="${t.bg}"/></linearGradient></defs>`;
  g+=txt(430,260,config.role,'small')+txt(430,292,config.location,'small muted')+txt(54,414,`@${config.githubUsername}  /  SQUARES • BUILT IN PUBLIC`,'tiny muted');
  return base(W,420,t,g,fontData);
}
function about(t){let g=txt(38,54,'ABOUT / GIT LOG','title');g+=`<path class="branch" d="M55 95 V 350" stroke="${t.accent}" stroke-width="3"/>`;
  config.about.slice(0,4).forEach((a,i)=>{const y=112+i*70,hash=Array.from(a.message).reduce((h,c)=>((h*31+c.charCodeAt(0))>>>0),7).toString(16).slice(0,7);g+=`<circle cx="55" cy="${y-5}" r="7" fill="${t.accent}" class="pop" style="animation-delay:${i*.5}s"/>`;g+=txt(78,y,hash,'tiny muted')+txt(160,y,a.message,'small')+txt(160,y+24,a.date+(i===0?'  (HEAD -> main)':''),'tiny muted');});
  return base(W,390,t,g,fontData);
}
function stack(t){let g=txt(38,54,'STACK / TOOLBOX','title');const iconKeys={'Linux':'siLinux','Kali Linux':'siKalilinux','Python':'siPython','JavaScript':'siJavascript','Node.js':'siNodedotjs','TypeScript':'siTypescript','React':'siReact','Next.js':'siNextdotjs','Tailwind CSS':'siTailwindcss','Docker':'siDocker','Git':'siGit','GitHub Actions':'siGithubactions','Kotlin':'siKotlin','ESP32':'siEspressif','PlatformIO':'siPlatformio','Wireshark':'siWireshark'};config.stack.slice(0,16).forEach((name,i)=>{const col=i%8,row=Math.floor(i/8),x=48+col*150,y=92+row*125,path=simpleIcons[iconKeys[name]]?.path;const mark=path?`<path d="${path}" transform="translate(${x+15} ${y+15}) scale(1.1)" fill="${t.accent}"/>`:`<rect x="${x+15}" y="${y+15}" width="24" height="24" rx="5" fill="none" stroke="${t.accent}" stroke-width="2"/><path d="M${x+20} ${y+11}v4 M${x+27} ${y+11}v4 M${x+34} ${y+11}v4 M${x+20} ${y+39}v4 M${x+27} ${y+39}v4 M${x+34} ${y+39}v4" stroke="${t.accent}" stroke-width="1.5"/><text x="${x+27}" y="${y+32}" text-anchor="middle" font-size="11" fill="${t.accent}">${esc(name.slice(0,1).toUpperCase())}</text>`;g+=`<g class="flip" style="animation-delay:${i*.18}s">${rect(x,y,54,t.squares[1],8)}<rect x="${x+8}" y="${y+8}" width="38" height="38" rx="5" fill="${t.bg}" stroke="${t.border}"/>${mark}<text x="${x+27}" y="${y+76}" text-anchor="middle" class="tiny">${esc(name.slice(0,13))}</text></g>`;});return base(W,350,t,g,fontData);}
function statsCard(t){let g=txt(38,54,'GITHUB / ACTIVITY','title')+sampleLabel('half');const items=[['COMMITS',stats.commits],['PULLS',stats.pullRequests],['ISSUES',stats.issues],['STARS',stats.stars],['REPOS',stats.repos]];const max=Math.max(1,...items.map(x=>x[1]));items.forEach(([label,val],i)=>{const x=44+i*116,h=40+Math.log1p(val)/Math.log1p(max)*145,y=300-h;g+=`<g class="drop" style="animation-delay:${i*.25}s">`;for(let j=0;j<Math.ceil(h/17);j++)g+=rect(x,y+j*17,70, t.squares[Math.min(4,Math.floor((j/Math.max(1,h/17))*5))],3,'',0);g+=`<text x="${x+35}" y="${y-13}" text-anchor="middle" font-size="19" font-weight="700">${val}</text><text x="${x+35}" y="330" text-anchor="middle" class="tiny muted">${label}</text></g>`;});return base(HALF,350,t,g,fontData);}
function languageCard(t){let g=txt(38,54,'LANGUAGES / 100 CELLS','title')+sampleLabel('half');const cells=[];let total=0;for(const l of languages)total+=l.percent;let cursor=0;const normalized=languages.map(l=>({...l,percent:l.percent/Math.max(total,1)*100}));for(const l of normalized){for(let i=0;i<Math.round(l.percent);i++)cells.push(l.color);}
  for(let i=0;i<100;i++){const x=42+(i%10)*27,y=84+Math.floor(i/10)*23;g+=rect(x,y,20,cells[i]??t.squares[0],3,'pop',i*.025);}
  languages.forEach((l,i)=>{const x=340+(i%2)*138,y=110+Math.floor(i/2)*43;g+=`<rect x="${x}" y="${y-10}" width="10" height="10" rx="2" fill="${l.color}"/>`+txt(x+18,y,l.name,'tiny')+`<text x="${x+18}" y="${y+14}" class="tiny muted">${l.percent.toFixed(1)}%</text>`;});return base(HALF,350,t,g,fontData);}
function streakCard(t){let g=txt(38,54,'STREAK / CONTRIBUTION YEAR','title')+sampleLabel('full');const days=contributions.slice(-371);const longStart=streak.longestStart?days.findIndex(d=>d.date===streak.longestStart):-1;const longEnd=streak.longestEnd?days.findIndex(d=>d.date===streak.longestEnd):-1;days.forEach((d,i)=>{const x=40+Math.floor(i/7)*14,y=84+(i%7)*14;const intensity=Math.min(4,Math.max(0,Math.ceil((d.contributionCount||0)/3)));const inLongest=longStart>=0&&longEnd>=longStart&&i>=longStart&&i<=longEnd;g+=rect(x,y,10,inLongest?t.accent:t.squares[intensity],2,inLongest?'pop':'',inLongest?5+(i-longStart)*.12:i*.001);});g+=txt(850,125,String(streak.total),'title')+txt(850,150,'TOTAL CONTRIBUTIONS','tiny muted')+txt(850,205,String(streak.current),'title')+txt(850,230,'CURRENT STREAK','tiny muted')+txt(850,285,String(streak.longest),'title')+txt(850,310,'LONGEST STREAK','tiny muted')+txt(850,355,`${streak.longestStart??'—'} → ${streak.longestEnd??'—'}`,'tiny muted');return base(W,390,t,g,fontData);}
function projectsHeading(t){return base(W,100,t,txt(38,60,'SELECTED PROJECTS / REPOSITORIES','title')+txt(1240,60,'FOUR BUILDS  •  CLICK TO EXPLORE','tiny muted'),fontData);}
function projectCard(t,p,i){const words=p.description.split(/\s+/);const lines=[];let line='';for(const word of words){if((line+' '+word).trim().length>68){lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);let g=txt(30,48,p.name,'title');lines.slice(0,2).forEach((line,j)=>g+=txt(30,82+j*20,line,'small muted'));g+=`<circle cx="40" cy="136" r="6" fill="${({'Python':'#3572A5','TypeScript':'#3178C6','JavaScript':'#F1E05A','Kotlin':'#A97BFF'}[p.language]??t.accent)}"/>`+txt(56,141,p.language,'tiny');p.tags.forEach((tag,j)=>{const x=30+j*130;g+=`<rect x="${x}" y="166" width="116" height="28" rx="7" fill="${t.squares[1]}"/>`+`<text x="${x+58}" y="184" text-anchor="middle" class="tiny">${esc(tag)}</text>`;});return base(HALF,220,t,g,fontData);}
function linkCard(t,l){const iconKey={instagram:'siInstagram',github:'siGithub',linkedin:'siLinkedin'}[l.icon];const path=iconKey&&simpleIcons[iconKey]?.path;let mark;if(path)mark=`<path d="${path}" transform="translate(27 27) scale(1.1)" fill="${t.accent}"/>`;else if(l.icon==='instagram')mark=`<rect x="29" y="29" width="20" height="20" rx="6" fill="none" stroke="${t.accent}" stroke-width="2"/><circle cx="39" cy="39" r="5" fill="none" stroke="${t.accent}" stroke-width="2"/><circle cx="46" cy="32" r="1.5" fill="${t.accent}"/>`;else if(l.icon==='github')mark=`<path d="M39 28l-6-3-1 7c-3 2-4 5-4 9 0 7 5 11 11 11s11-4 11-11c0-4-1-7-4-9l-1-7-6 3z" fill="none" stroke="${t.accent}" stroke-width="2" stroke-linejoin="round"/><path d="M34 39h.1M44 39h.1M35 45q4 3 8 0" stroke="${t.accent}" stroke-width="2" stroke-linecap="round"/>`;else if(l.icon==='linkedin')mark=`<rect x="28" y="28" width="22" height="22" rx="3" fill="none" stroke="${t.accent}" stroke-width="2"/><text x="39" y="44" text-anchor="middle" font-size="13" font-weight="700" fill="${t.accent}">in</text>`;else mark=`<rect x="28" y="30" width="22" height="17" rx="2" fill="none" stroke="${t.accent}" stroke-width="2"/><path d="M29 31l10 8 10-8" fill="none" stroke="${t.accent}" stroke-width="2"/>`;const g=`<rect x="18" y="18" width="42" height="42" rx="10" fill="${t.squares[1]}"/>${mark}<text x="76" y="44" class="small">${esc(l.label)}</text>`;return base(280,80,t,g,fontData);}
function footer(t){let g=txt(38,58,'$ git push origin main','small')+txt(1240,58,'Everything up-to-date','small');for(let i=0;i<44;i++)g+=rect(40+i*27,84,20,t.squares[1+(i%4)],3,'pop',i*.05);return base(W,130,t,g,fontData);}
function makeSampleDays(){const days=[];const start=new Date();start.setDate(start.getDate()-363);for(let i=0;i<364;i++){const d=new Date(start);d.setDate(start.getDate()+i);days.push({date:d.toISOString().slice(0,10),contributionCount:(i*7%13<4?0:(i*3%9)+1)});}return days;}

const cards=[];
for(const [key,fn] of Object.entries({header,about,stack,stats:statsCard,languages:languageCard,streak:streakCard,projectsHeading:projectsHeading,project1:t=>projectCard(t,repos[0],0),project2:t=>projectCard(t,repos[1],1),project3:t=>projectCard(t,repos[2],2),project4:t=>projectCard(t,repos[3],3),linkInstagram:t=>linkCard(t,config.links[0]),linkGitHub:t=>linkCard(t,config.links[1]),linkLinkedIn:t=>linkCard(t,config.links[2]),linkEmail:t=>linkCard(t,config.links[3]),footer})){
  fontData=await getFontData(cardCharacters(key));
  const [light,dark]=await Promise.all([fn(themes.light),fn(themes.dark)]);
  for(const [theme,svg] of [['light',light],['dark',dark]]){const out=join(here,'cards',`${key}-${theme}.svg`);await mkdir(dirname(out),{recursive:true});await writeFile(out,svg);}
  cards.push(key);
}
const picture=(key,alt,width='100%')=>`<picture>\n  <source media=\"(prefers-color-scheme: dark)\" srcset=\"profile/cards/${key}-dark.svg\">\n  <img src=\"profile/cards/${key}-light.svg\" alt=\"${esc(alt)}\" width=\"${width}\" />\n</picture>`;
const lines=[`<!-- Generated by profile/render.mjs. Edit profile/config.json, then run npm run render. -->`,`# ${config.name}`,picture('header',`${config.name} — ${config.role}`),``,picture('about','About me, presented as a git log graph'),``,picture('stack','Technology stack tiles'),``,`<table><tr><td width=\"49%\">${picture('stats','GitHub activity statistics')}</td><td width=\"49%\">${picture('languages','Programming language distribution')}</td></tr></table>`,``,picture('streak','Contribution calendar and streak statistics'),``,picture('projectsHeading','Selected projects heading'),``,`<table><tr><td width=\"49%\"><a href=\"${repos[0].url}\">${picture('project1',`${repos[0].name}: ${repos[0].description}`)}</a></td><td width=\"49%\"><a href=\"${repos[1].url}\">${picture('project2',`${repos[1].name}: ${repos[1].description}`)}</a></td></tr><tr><td width=\"49%\"><a href=\"${repos[2].url}\">${picture('project3',`${repos[2].name}: ${repos[2].description}`)}</a></td><td width=\"49%\"><a href=\"${repos[3].url}\">${picture('project4',`${repos[3].name}: ${repos[3].description}`)}</a></td></tr></table>`,``,`<table><tr>${config.links.map((link,i)=>`<td width=\"23%\"><a href=\"${link.url}\">${picture(['linkInstagram','linkGitHub','linkLinkedIn','linkEmail'][i],`${link.label} link`)}</a></td>`).join('')}</tr></table>`,``,picture('footer','Git push complete — everything up-to-date'),``];
await writeFile(join(root,'README.md'),lines.join('\n'));
console.log(`Rendered ${cards.length*2} SVG cards (light + dark) and README.md${sample?' using clearly labelled sample metrics.':' using fetched GitHub data.'}`);
