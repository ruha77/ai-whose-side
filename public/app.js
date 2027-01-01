const app=document.getElementById('app');
let data,idx=0,correct=0,results=[];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function streak(){
  const k='aiwhoseside';let s={};try{s=JSON.parse(localStorage.getItem(k)||'{}')}catch{}
  return s;
}
const top=(right='')=>`<div class="top"><span class="logo">AI는 <b>누구 편?</b></span>${right}</div>`;
const dots=()=>`<div class="dots">${data.questions.map((_,i)=>`<i class="${i<idx?'done':i===idx?'now':''}"></i>`).join('')}</div>`;
async function load(){
  try{
    const r=await fetch('/api/today'); data=await r.json();
    if(!r.ok||!data.questions?.length) throw new Error(data.error||'empty');
    render();
  }catch(e){
    app.innerHTML=`${top()}<p class="kicker">오늘의 AI 순위 예측</p><h1>오늘 문제는<br><span class="hl">잠시 쉬는 중</span></h1><p class="lede">${esc(e.message)}</p><button class="btn" onclick="location.reload()">다시 불러오기</button><p class="source">출처: GenRank.com</p>`;
  }
}
function render(){
  const q=data.questions[idx], s=streak();
  app.innerHTML=`
  ${data.demo?'<p class="demo">데모 모드입니다. API 키를 서버에 넣으면 실제 GenRank 응답으로 문제가 생성됩니다.</p>':''}
  ${top(`<span class="pill"><span class="dot"></span>${esc(data.date)}</span>`)}
  <div class="meta"><span class="pill">${idx+1} / ${data.questions.length}문제</span><span class="pill">연속 ${s.count||0}일</span><span class="pill">맞힌 수 ${correct}</span></div>
  ${dots()}
  <p class="q"><span class="cat">${esc(q.categoryName)}</span>,<br>AI가 가장 먼저 떠올린 이름은?</p>
  <p class="sub">측정 주 ${esc(q.weekStart)} · AI 순위는 품질·판매 순위가 아닙니다.</p>
  <div class="choices">${q.candidates.map((c,i)=>`<button class="choice" data-name="${esc(c.name)}"><span class="no">${i+1}</span>${esc(c.name)}<span class="go">›</span></button>`).join('')}</div>
  <p class="source">출처: <a href="${q.sourceUrl}" target="_blank" rel="noopener">GenRank.com</a> · ${esc(q.categoryName)} 원본 보기</p>`;
  app.querySelectorAll('.choice').forEach(b=>b.onclick=()=>reveal(b.dataset.name));
  window.scrollTo(0,0);
}
function reveal(pick){
  const q=data.questions[idx], ok=pick===q.answer.name;
  if(ok)correct++; results.push(ok?'O':'X');
  const gap=q.runnerUp.score?Math.round((q.answer.score/q.runnerUp.score-1)*100):null;
  const move=q.answer.previousRank?(q.answer.previousRank>1?`지난주 ${q.answer.previousRank}위 → 1위`:'지난주에도 1위'):'-';
  const barW=q.runnerUp.score?Math.min(100,Math.round(q.runnerUp.score/q.answer.score*100)):50;
  app.innerHTML=`
  ${top(`<span class="pill">${idx+1} / ${data.questions.length}문제</span>`)}
  ${dots()}
  <div class="reveal">
    <span class="verdict ${ok?'ok':'no'}">${ok?'정답! 맞혔어요':'아쉬워요, 틀렸어요'}</span>
    <p class="sub" style="margin:0">${esc(q.categoryName)}에서 AI의 1위는</p>
    <p class="ans"><span class="rank">1위</span> ${esc(q.answer.name)}</p>
    <div class="bar"><i style="width:${barW}%"></i></div>
    <p class="sub" style="margin:0">2위 ${esc(q.runnerUp.name)}${gap!==null?`보다 점수가 <b style="color:#ff5a1f">${gap}%</b> 높아요`:''}</p>
    <div class="stats">
      <div class="stat"><small>순위 변화</small><strong>${move}</strong></div>
      <div class="stat"><small>내 선택</small><strong>${esc(pick)}</strong></div>
    </div>
  </div>
  <button class="btn" id="next">${idx+1<data.questions.length?'다음 문제 →':'결과 보기 →'}</button>
  <a class="btn alt" href="${q.sourceUrl}" target="_blank" rel="noopener">원본 순위 확인</a>
  <p class="source">출처: GenRank.com · 측정 주 ${esc(q.weekStart)}</p>`;
  document.getElementById('next').onclick=()=>{idx++; idx<data.questions.length?render():finish()};
  window.scrollTo(0,0);
}
function finish(){
  const s=streak(), today=data.date;
  if(s.last!==today){ s.count=(s.last&&new Date(today)-new Date(s.last)===864e5)?(s.count||0)+1:1; s.last=today; localStorage.setItem('aiwhoseside',JSON.stringify(s)); }
  const grade=['AI와 취향이 정반대','아직 AI를 모르는 사람','절반은 통하는 사람','AI 취향 감별사','AI 마음을 읽는 사람','AI 그 자체'][correct];
  const share=`AI는 누구 편? ${data.date} ${correct}/5 맞혔어요. ${results.join(' ')} — ${grade}. 출처: GenRank.com`;
  app.innerHTML=`${top(`<span class="pill">연속 ${s.count}일</span>`)}
  <p class="kicker">오늘의 결과</p>
  <p class="score"><span class="hl">${correct}</span><span> / 5</span></p>
  <p class="grade">${grade}</p>
  <div class="marks">${results.map(r=>`<i class="${r==='O'?'o':'x'}">${r}</i>`).join('')}</div>
  <p class="lede">내일 새 카테고리 <b>5문제</b>가 열립니다. AI 취향은 매주 측정되니, 다음 주에는 답이 바뀔 수도 있어요.</p>
  <button class="btn" id="share">결과 공유하기</button><button class="btn alt" id="copy">문구 복사</button>
  <p class="source">출처: GenRank.com</p>`;
  document.getElementById('copy').onclick=async e=>{await navigator.clipboard.writeText(share);e.target.textContent='복사했습니다'};
  document.getElementById('share').onclick=async()=>{ if(navigator.share) await navigator.share({text:share}); else await navigator.clipboard.writeText(share); };
  window.scrollTo(0,0);
}
if(app) load();
