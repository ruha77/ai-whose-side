import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4173;
const API_BASE = 'https://www.genrank.com/api/v2';
// 로컬 .env 자동 로드 (배포 환경에서는 플랫폼 환경변수가 우선)
try{ for(const line of fs.readFileSync(path.join(root,'.env'),'utf8').split(/\n/)){ const m=line.match(/^([A-Z_]+)=(.*)$/); if(m && process.env[m[1]]===undefined) process.env[m[1]]=m[2].trim(); } }catch{}
const KEY = process.env.GENRANK_API_KEY || '';
const cacheFile = path.join(root, '.cache-week.json');

// 데모 데이터: 공모전 페이지에 공개된 2026-53주 상위 3개 표기 기반.
// 실서비스에서는 GENRANK_API_KEY가 있으면 API 응답으로 완전히 대체된다.
// 화면에는 데모임을 명시해 실제 데이터로 오인하지 않게 한다.
const DEMO = [
  { key:'cafe-bakery', name:'카페 및 베이커리', week:'2026-12-27', rows:[['컴포즈커피',100],['투썸',82],['메가커피',76],['스타벅스',64]] },
  { key:'shopping-app', name:'쇼핑 앱 및 오픈마켓', week:'2026-12-27', rows:[['쿠팡',100],['무신사',71],['알리익스프레스',65],['네이버쇼핑',58]] },
  { key:'k-drama', name:'K-드라마', week:'2026-12-27', rows:[['갯마을 차차차',100],['오징어 게임',94],['나의 아저씨',81],['사랑의 불시착',72]] },
  { key:'cat', name:'고양이', week:'2026-12-27', rows:[['랙돌',100],['메인쿤',88],['샴',79],['코리안숏헤어',66]] },
  { key:'convenience', name:'편의점', week:'2026-12-27', rows:[['CU',100],['GS25',92],['세븐일레븐',74],['이마트24',55]] },
];

function seedRand(seed){ let h=2166136261; for(const c of seed){h^=c.codePointAt(0);h=Math.imul(h,16777619)} return ()=>{h=Math.imul(h^h>>>15,2246822519);h^=h>>>13;return (h>>>0)/4294967296} }
function shuffle(a,r){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function todayKST(){ return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date()) }

async function genrank(pathname){
  const res = await fetch(`${API_BASE}${pathname}`, { headers:{ Authorization:`Bearer ${KEY}` } });
  if(!res.ok) throw new Error(`GenRank API ${res.status}`);
  return res.json();
}

async function buildFromApi(date){
  // 주간 캐시: 같은 날짜 묶음은 저장해 재사용
  try{
    const c = JSON.parse(fs.readFileSync(cacheFile,'utf8'));
    if(c.date===date && c.questions?.length) return c;
  }catch{}
  const cats = await genrank('/categories?language=ko&limit=1000');
  // 전체 657개 중 구체적인 하위 카테고리(level>=2)만 출제해 문제가 뻔해지지 않게 한다
  const usable = (cats.categories||[]).filter(c=>c.level>=2 && c.leaders?.length>=3 && c.brands>=4);
  const r = seedRand(date);
  const picked = shuffle(usable,r);
  const questions=[];
  for(const c of picked){
    if(questions.length>=5) break;
    const data = await genrank(`/categories/${encodeURIComponent(c.key)}/rankings?language=ko&limit=8`);
    const rows = data.rankings||[];
    if(rows.length<4 || new Set(rows.slice(0,8).map(x=>x.name)).size<4) continue;
    const candidates = shuffle([rows[0],rows[1],rows[2],rows[3+Math.floor(r()*Math.min(4,rows.length-3))]],r)
      .map(x=>({name:x.name, slug:x.slug}));
    questions.push({
      categoryKey:c.key, categoryName:c.name_ko, weekStart:data.week_start,
      candidates,
      answer:{ name:rows[0].name, slug:rows[0].slug, score:rows[0].score, previousRank:rows[0].previous_rank },
      runnerUp:{ name:rows[1].name, score:rows[1].score },
      sourceUrl:`https://www.genrank.com/ko-kr/c/${c.key}`,
    });
  }
  const out={date, demo:false, questions};
  fs.writeFileSync(cacheFile, JSON.stringify(out));
  return out;
}

function buildDemo(date){
  const r=seedRand(date);
  return { date, demo:true, questions: DEMO.map(d=>({
    categoryKey:d.key, categoryName:d.name, weekStart:d.week,
    candidates: shuffle(d.rows,r).map(([name])=>({name,slug:''})),
    answer:{name:d.rows[0][0],slug:'',score:d.rows[0][1],previousRank:null},
    runnerUp:{name:d.rows[1][0],score:d.rows[1][1]},
    sourceUrl:'https://www.genrank.com/ko-kr/contest',
  }))};
}

function html(title, desc, body=''){
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:type" content="website"><meta property="og:image" content="/og.svg"><link rel="stylesheet" href="/style.css"></head>
<body>${body}<script src="/app.js"></script></body></html>`;
}

const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x');
  const send=(code,type,body)=>{res.writeHead(code,{'content-type':type});res.end(body)};
  try{
    if(url.pathname==='/api/today'){
      const date=todayKST();
      const data = KEY ? await buildFromApi(date) : buildDemo(date);
      return send(200,'application/json',JSON.stringify(data));
    }
    if(url.pathname==='/health') return send(200,'application/json',JSON.stringify({ok:true,demo:!KEY}));
    if(url.pathname==='/robots.txt') return send(200,'text/plain','User-agent: *\nAllow: /\nSitemap: /sitemap.xml\n');
    if(url.pathname==='/sitemap.xml'){
      let keys=DEMO.map(d=>d.key);
      try{ const c=JSON.parse(fs.readFileSync(cacheFile,'utf8')); if(c.questions?.length) keys=c.questions.map(q=>q.categoryKey); }catch{}
      const urls=['/',...keys.map(k=>`/category/${k}`)].map(u=>`<url><loc>${u}</loc></url>`).join('');
      return send(200,'application/xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
    }
    if(url.pathname.startsWith('/category/')){
      const key=decodeURIComponent(url.pathname.slice(10));
      const d=DEMO.find(x=>x.key===key);
      let name=d?d.name:key;
      try{ const c=JSON.parse(fs.readFileSync(cacheFile,'utf8')); const q=c.questions?.find(q=>q.categoryKey===key); if(q) name=q.categoryName; }catch{}
      return send(200,'text/html; charset=utf-8',html(`${name} — AI는 누구 편?`,`AI가 이번 주 ${name}에서 가장 먼저 떠올린 이름을 맞히는 게임. 출처: GenRank.com`,
        `<main class="wrap"><div class="top"><span class="logo">AI는 <b>누구 편?</b></span></div><p class="kicker">오늘의 AI 순위 예측</p><h1>${name},<br><span class="hl">AI의 1위는?</span></h1><p class="lede">오늘의 5문제 중 하나로 출제되는 카테고리입니다.</p><p><a class="btn" href="/">오늘 문제 풀기 →</a></p><p class="source">출처: GenRank.com</p></main>`));
    }
    if(url.pathname==='/'||url.pathname==='/index.html'){
      return send(200,'text/html; charset=utf-8',html('AI는 누구 편? — 오늘의 AI 순위 예측 게임','매일 AI 6곳이 이번 주 가장 먼저 떠올린 이름을 맞히는 5문제 게임. 출처: GenRank.com',
        `<main class="wrap" id="app"><div class="top"><span class="logo">AI는 <b>누구 편?</b></span><span class="pill"><span class="dot"></span>하루 5문제</span></div><p class="kicker">오늘의 AI 순위 예측</p><h1>AI는<br><span class="hl">누구 편?</span></h1><p class="lede">AI가 이번 주 <b>가장 먼저 떠올린 이름</b>을 맞혀보세요.</p><p class="hero-q">아기띠 1위, AI는 누구를 먼저 떠올릴까? <b>정답은 의외일 수 있어요.</b></p><p class="source">출처: GenRank.com</p></main>`));
    }
    const file=path.join(root,'public',url.pathname);
    if(fs.existsSync(file)&&fs.statSync(file).isFile()){
      const type=url.pathname.endsWith('.css')?'text/css':url.pathname.endsWith('.svg')?'image/svg+xml':'text/javascript';
      return send(200,type,fs.readFileSync(file));
    }
    return send(404,'text/plain','not found');
  }catch(e){
    return send(502,'application/json',JSON.stringify({error:'데이터를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.',detail:String(e.message||e)}));
  }
});
server.listen(PORT,'0.0.0.0',()=>console.log(`http://localhost:${PORT} demo=${!KEY}`));
