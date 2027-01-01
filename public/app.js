const app=document.getElementById('app');
let data,idx=0,correct=0,results=[];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function streak(){
  const k='aiwhoseside';let s={};try{s=JSON.parse(localStorage.getItem(k)||'{}')}catch{}
  return s;
}
async function load(){
  try{
    const r=await fetch('/api/today'); data=await r.json();
    if(!r.ok||!data.questions?.length) throw new Error(data.error||'empty');
    render();
  }catch(e){
    app.innerHTML=`<p class="kicker">AI는 누구 편?</p><h1>오늘 문제는<br>잠시 쉬는 중</h1><p class="lede">${esc(e.message)}</p><button class="btn" onclick="location.reload()">다시 불러오기</button><p class="source">출처: GenRank.com</p>`;
  }
}
function render(){
  const q=data.questions[idx], s=streak();
  app.innerHTML=`
  ${data.demo?'<p class="demo">데모 모드입니다. API 키를 서버에 넣으면 실제 GenRank 응답으로 문제가 생성됩니다.</p>':''}
  <p class="kicker">AI는 누구 편? · ${data.date}</p>
  <div class="meta"><span>${idx+1} / ${data.questions.length}문제</span><span>연속 ${s.count||0}일</span><span>맞힌 수 ${correct}</span></div>
  <div class="progress"><i style="width:${idx/data.questions.length*100}%"></i></div>
  <p class="q">${esc(q.categoryName)},<br>AI가 가장 먼저 떠올린 이름은?</p>
  <p class="sub">측정 주 ${esc(q.weekStart)} · AI 순위는 품질·판매 순위가 아닙니다.</p>
  ${q.candidates.map((c,i)=>`<button class="choice" data-name="${esc(c.name)}"><span class="no">0${i+1}</span>${esc(c.name)}</button>`).join('')}
  <p class="source">출처: <a href="${q.sourceUrl}" target="_blank" rel="noopener">GenRank.com</a> · ${esc(q.categoryName)} 원본 보기</p>`;
  app.querySelectorAll('.choice').forEach(b=>b.onclick=()=>reveal(b.dataset.name));
}
function reveal(pick){
  const q=data.questions[idx], ok=pick===q.answer.name;
  if(ok)correct++; results.push(ok?'O':'X');
  const gap=q.runnerUp.score?Math.round((q.answer.score/q.runnerUp.score-1)*100):null;
  const move=q.answer.previousRank?(q.answer.previousRank>1?`지난주 ${q.answer.previousRank}위에서 올라왔습니다.`:'지난주에도 1위였습니다.'):'';
  app.innerHTML=`
  <p class="kicker">${ok?'맞혔습니다':'아쉽습니다'} · ${idx+1} / ${data.questions.length}</p>
  <div class="reveal"><p class="sub">${esc(q.categoryName)}에서 AI의 1위는</p><p class="ans">${esc(q.answer.name)}</p>
  <p class="lede">${gap!==null?`2위 ${esc(q.runnerUp.name)}보다 점수가 ${gap}% 높습니다.`:''} ${move}</p>
  <p class="sub">내 선택: ${esc(pick)}</p></div>
  <button class="btn" id="next">${idx+1<data.questions.length?'다음 문제':'결과 보기'}</button>
  <a class="btn alt" href="${q.sourceUrl}" target="_blank" rel="noopener">원본 순위 확인</a>
  <p class="source">출처: GenRank.com · 측정 주 ${esc(q.weekStart)}</p>`;
  document.getElementById('next').onclick=()=>{idx++; idx<data.questions.length?render():finish()};
}
function finish(){
  const s=streak(), today=data.date;
  if(s.last!==today){ s.count=(s.last&&new Date(today)-new Date(s.last)===864e5)?(s.count||0)+1:1; s.last=today; localStorage.setItem('aiwhoseside',JSON.stringify(s)); }
  const grade=['AI와 취향이 정반대','아직 AI를 모르는 사람','절반은 통하는 사람','AI 취향 감별사','AI 마음을 읽는 사람','AI 그 자체'][correct];
  const share=`AI는 누구 편? ${data.date} ${correct}/5 맞혔어요. ${results.join(' ')} — ${grade}. 출처: GenRank.com`;
  app.innerHTML=`<p class="kicker">오늘의 결과 · 연속 ${s.count}일</p><p class="score">${correct}<span style="font-size:32px"> / 5</span></p>
  <p class="q">${grade}</p><p class="lede">내일 새 카테고리 5문제가 열립니다. AI 취향은 매주 측정되니, 다음 주에는 답이 바뀔 수도 있어요.</p>
  <button class="btn" id="share">결과 공유하기</button><button class="btn alt" id="copy">문구 복사</button>
  <p class="source">출처: GenRank.com</p>`;
  document.getElementById('copy').onclick=async e=>{await navigator.clipboard.writeText(share);e.target.textContent='복사했습니다'};
  document.getElementById('share').onclick=async()=>{ if(navigator.share) await navigator.share({text:share}); else await navigator.clipboard.writeText(share); };
}
if(app) load();
