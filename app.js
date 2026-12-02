const $=s=>document.querySelector(s);
const paths={tree:'M12 7v5M5 17v-5h14v5 M9 2h6v5H9z M2 17h6v5H2z M16 17h6v5h-6z',book:'M12 6Q7 2 2 5v14q5-3 10 1 5-4 10-1V5q-5-3-10 1v14',reset:'M4 10a8 8 0 1 1 1 8 M4 4v6h6',play:'m7 4 13 8-13 8z',step:'m5 5 10 7-10 7z M19 5v14',inspect:'M3 4h18v16H3z M14 4v16 M6 8h5 M6 12h4',fit:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',model:'M18 3H6l7 9-7 9h12',log:'M8 6h13 M8 12h13 M8 18h13 M3 6h1 M3 12h1 M3 18h1',pause:'M8 4v16 M16 4v16'};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';}
document.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i));
let variable=[];
const displayName=name=>name.replace(/(\d+)$/, digits=>Array.from(digits,d=>'₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join(''));
const fmt=v=>Number(v.toPrecision(7)).toString();
const label=b=>variable[b.axis]+' '+(b.upper?'≤':'≥')+' '+b.value;
const cap=s=>s==='integer'?'Feasible':s[0].toUpperCase()+s.slice(1);
let run,selected,problem=parseModel(assignment),zoom=1,timer=null;
function stop(){clearInterval(timer);timer=null;$('#auto').innerHTML=icon('play')+'Auto-run';}
function reset(){
  stop();
  zoom=1;
  variable=problem.variables.map(displayName);
  run=search(problem);
  selected=run.nodes[0];
  renderFormulation(problem);
  showRootRelaxation(problem);
  render();
  $('.canvas').scrollTo(0,0);
}
function next(){
  const node=run.advance();
  if(!node) return;
  selected=node;
  render();
  revealNode();
  $('#nodes [aria-pressed="true"]').classList.add('just-solved');
  for(const child of node.children){
    $('#nodes [data-node="'+child.id+'"]').classList.add('just-added');
    $('#edges [data-child="'+child.id+'"]').classList.add('just-connected');
  }
  $('#log .entry').classList.add('just-logged');
}
const cardWidth=182, cardHeight=94, columnWidth=205, levelHeight=148;
function treeSize(){
  const leaves=run.nodes.filter(node=>!node.children.length).length;
  const depth=Math.max(...run.nodes.map(node=>node.depth));
  return {width:leaves*columnWidth+24,height:depth*levelHeight+cardHeight+40};
}
function revealNode(){
  const canvas=$('.canvas');
  const card=$('#nodes [aria-pressed="true"]');
  if(!card)return;
  const view=canvas.getBoundingClientRect(), box=card.getBoundingClientRect();
  if(box.left<view.left+5 || box.right>view.right-5 || box.top<view.top+5 || box.bottom>view.bottom-5){
    canvas.scrollBy((box.left+box.right-view.left-view.right)/2,(box.top+box.bottom-view.top-view.bottom)/2);
  }
}
function tree(){
  const canvas=$('.canvas'), size=treeSize();
  const width=Math.max(canvas.clientWidth,size.width*zoom);
  const world=$('#world');
  world.style.width=width+'px';
  world.style.height=Math.max(canvas.clientHeight,size.height*zoom)+'px';
  let leaves=0;
  const edges=[], cards=[];
  function draw(node){
    const childPositions=node.children.map(draw);
    const x=childPositions.length
      ? (childPositions[0]+childPositions[1])/2
      : (width-size.width*zoom)/2+(12+(leaves++ + .5)*columnWidth)*zoom;
    const y=run.nodes.length===1 ? (canvas.clientHeight-cardHeight*zoom)/2 : (16+node.depth*levelHeight)*zoom;
    childPositions.forEach((childX,index)=>{
      const from=y+cardHeight*zoom, to=y+levelHeight*zoom, mid=(from+to)/2;
      edges.push('<path data-child="'+node.children[index].id+'" pathLength="1" fill="none" stroke="#8aa0b0" stroke-width="1.5" d="M'+x+' '+from+' V'+mid+' H'+childX+' V'+to+'"/>');
      const caption=label(node.children[index].branches.at(-1));
      edges.push('<g transform="translate('+childX+' '+mid+') scale('+zoom+')"><rect x="-32" y="-9" width="64" height="18" rx="4" fill="#f9fcfd"/><text text-anchor="middle" y="4" font-family="Consolas,monospace" font-size="12" fill="#455a66">'+caption+'</text></g>');
    });
    const point=node.lp?'('+node.lp.point.map(fmt).join(', ')+') · z '+fmt(node.lp.z):node.status==='pending'?'Awaiting LP solve':node.bound===-Infinity?'LP infeasible':node.status==='unbounded'?'Unbounded LP':'Bound '+fmt(problem.direction*node.bound);
    const decision={pending:'In search queue',unbounded:'Unbounded LP',integer:node===run.incumbent?'Best feasible solution':'Feasible solution',branched:'Split on '+variable[node.axis],pruned:node.bound===-Infinity?'Pruned as infeasible':'Pruned by bound'}[node.status];
    cards.push('<button aria-pressed="'+(node===selected)+'" class="node '+node.status+(node===selected?' selected':'')+'" data-node="'+node.id+'" style="width:'+cardWidth+'px;height:'+cardHeight+'px;left:'+x+'px;top:'+y+'px;transform:translateX(-50%) scale('+zoom+');transform-origin:top center"><strong><b class="dot '+node.status+'"></b>Node '+node.id+'</strong><small>'+point+'</small><span class="nodeDecision">'+decision+'</span></button>');
    return x;
  }
  draw(run.nodes[0]);
  $('#nodes').innerHTML=cards.reverse().join('');
  $('#edges').innerHTML=edges.join('');
  $('#scale').textContent=Math.round(zoom*100)+'%';
  $('#jumpNode').innerHTML=run.nodes.map(node=>'<option value="'+node.id+'"'+(node===selected?' selected':'')+'>Node '+node.id+' · '+cap(node.status)+'</option>').join('');
}
function expression(coefficients) {
  const terms = [];
  coefficients.forEach((value, index) => {
    if (value === 0) return;
    const magnitude = Math.abs(value);
    const sign = value < 0 ? '−' : '+';
    const prefix = terms.length ? ' ' + sign + ' ' : (value < 0 ? '−' : '');
    terms.push(prefix + (magnitude === 1 ? '' : magnitude) + variable[index]);
  });
  return terms.join('') || '0';
}

function renderFormulation(model) {
  const lines=text=>text.split(/[;\n]/).map(line=>line.trim()).filter(Boolean);
  const escape=text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const pretty=text=>escape(text.replaceAll('<=','≤').replaceAll('>=','≥').replace(/\bx_?(\d+)\b/gi,(_,digits)=>displayName('x'+digits)));
  const constraints=lines(model.input.constraints).map(line=>'<li>'+pretty(line)+'</li>').join('') || '<li>None</li>';
  const domains=model.variables.map((name,i)=>variable[i]+' · '+model.domains[i]+(model.domains[i]==='binary'?'':model.free[i]?' · free':' · ≥ 0'));
  const bounds=lines(model.input.restrictions).filter(line=>/[=<>≤≥]/.test(line)).map(pretty);
  $('#model').innerHTML = `
    <dl class="model-grid">
      <div class="model-objective">
        <dt>${model.direction===1?"Maximize":"Minimize"}</dt>
        <dd class="model-equation">z = ${expression(model.objective)}${model.offset ? (model.offset>0?" + ":" − ")+Math.abs(model.offset) : ""}</dd>
      </div>
      <div>
        <dt>Subject to</dt>
        <dd><ul class="model-constraints">${constraints}</ul></dd>
      </div>
      <div>
        <dt>Variable restrictions</dt>
        <dd class="model-domain">${[...domains,...bounds].join("<br>")}</dd>
      </div>
    </dl>`;
}
function render(){
  const n=selected,done=!!run.halt || run.nodes.every(n=>n.status!=='pending');
  const best=run.incumbent;
  $('#point-label').textContent=done && !run.halt && best ? 'Optimal solution' : 'Best feasible solution';
  $('#result-point').textContent=best ? best.lp.point.map((v,i)=>variable[i]+' = '+fmt(v)).join(', ') : '—';
  $('#result-value').textContent=best ? 'z = '+fmt(best.lp.z) : '—';
  $('#result-count').textContent=run.history.length;
  $('#result-title').textContent=run.halt || (done ? (best?'Optimal result':'Infeasible model') : 'Search results');
  const pending=run.nodes.filter(node=>node.status==='pending');
  const upper=Math.max(best?problem.direction*best.lp.z:-Infinity,...pending.map(node=>node.bound));
  const boundLabel=problem.direction===1?'Upper bound':'Lower bound';
  $('#bound-label').textContent=boundLabel;
  $('#upper-bound').textContent=!run.halt && Number.isFinite(upper)?fmt(problem.direction*upper):'—';
  $('#open-count').textContent=pending.length;
  $('#finish').disabled=done;
  if(done)stop();
  $('#step').disabled=$('#auto').disabled=done;
  $('#counter').textContent='Step '+run.history.length+' · '+run.nodes.length+' '+(run.nodes.length===1?'node':'nodes');
  tree();
  const row=(k,v)=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>';
  const reason=n.status==='branched'?variable[n.axis]+' = '+fmt(n.lp.point[n.axis])+' is fractional. Branch on '+label(n.children[0].branches.at(-1))+' and '+label(n.children[1].branches.at(-1))+'.':n.reason || 'This node is waiting for its LP relaxation to be solved.';
  $('#inspector').innerHTML='<div class="nodeheading"><h3>Node '+n.id+'</h3><span class="badge '+n.status+'">'+cap(n.status)+'</span></div>'+row('Parent',n.parent?'Node '+n.parent.id:'Root')+row('Depth',n.depth)+row('Branch constraints',n.branches.map(label).join(', ') || 'None')+'<div class="sep"></div><div class="sectiontitle">LP relaxation</div><div class="solution">'+variable.map((v,i)=>'<span>'+v+' = '+(n.lp?fmt(n.lp.point[i]):'—')+'</span>').join('')+'</div>'+row('LP objective',n.lp?fmt(n.lp.z):'—')+row(boundLabel,Number.isFinite(n.bound)?fmt(problem.direction*n.bound):'—')+'<div class="sep"></div><div class="sectiontitle">Decision</div><div class="note">'+reason+'</div>';


  $('#log').innerHTML=run.history.slice().reverse().map((n,i)=>{
    const msg=n.status==='branched'?'Branched on '+variable[n.axis]+', creating nodes '+n.children.map(c=>c.id).join(' and ')+'.':n.status==='integer'?'Feasible solution found, z = '+fmt(n.lp.z)+'.':n.reason;
    return '<div class="entry"><em>Step '+(run.history.length-i)+'</em><b class="dot '+n.status+'"></b><span><strong>Node '+n.id+'</strong> · '+msg+'</span></div>';
  }).join('') || '<p class="muted">The root node is ready to solve.</p>';
}
$('#nodes').onclick=e=>{const btn=e.target.closest('[data-node]');if(btn){selected=run.nodes[Number(btn.dataset.node)];render();$('#inspector .nodeheading').classList.add('just-inspected');$('#nodes [aria-pressed="true"]').focus({preventScroll:true});}};
$('#auto').onclick=()=>{if(timer){stop();return;}$('#auto').innerHTML=icon('pause')+'Pause';timer=setInterval(next,950);next();};
$('#step').onclick=next;$('#reset').onclick=()=>reset();
$('#finish').onclick=()=>{
  stop();
  let node;
  while ((node=run.advance())) selected=node;
  if(run.incumbent) selected=run.incumbent;
  render();
  revealNode();
};
function fillEditor(input) {
  for(const key of ['sense','objective','constraints','restrictions']) $('#'+key).value=input[key];
  $('#input-error').textContent='';
}
$('#edit-model').onclick=()=>{
  stop();
  fillEditor(problem.input);
  $('#editor').showModal();
};
$('#restore').onclick=()=>fillEditor(assignment);
$('#cancel').onclick=()=>$('#editor').close();
$('#model-form').onsubmit=event=>{
  event.preventDefault();
  const input=Object.fromEntries(['sense','objective','constraints','restrictions'].map(key=>[key,$('#'+key).value]));
  try { problem=parseModel(input); }
  catch(error) { $('#input-error').textContent=error.message; return; }
  reset();
  $('#editor').close();
};
$('#plus').onclick=()=>{zoom=Math.min(2,zoom+.1);tree();};
$('#minus').onclick=()=>{zoom=Math.max(.3,zoom-.1);tree();};
$('#fit').onclick=()=>{
  const size=treeSize(),canvas=$('.canvas');
  zoom=Math.min(1,canvas.clientWidth/size.width,canvas.clientHeight/size.height);
  tree();
  canvas.scrollTo(0,0);
};
$('#jumpNode').onchange=event=>{
  selected=run.nodes[Number(event.target.value)];
  render();
  revealNode();
};
$('#help').onclick=()=>$('#guide').showModal();$('#close').onclick=()=>$('#guide').close();
const zoomBar=$('.zoom');$('.treeTools').append(zoomBar);
window.addEventListener('resize',tree);reset();
