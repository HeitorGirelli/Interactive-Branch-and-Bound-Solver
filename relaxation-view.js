function lpNumber(value) {
  const rounded = Number(value.toFixed(3));
  return Math.abs(rounded - value) > eps ? '≈ ' + rounded : '= ' + rounded;
}

function relaxationPlot(vertices, optimum) {
  // The centroid lies inside this bounded convex region. Polar order traces its perimeter.
  const center = [0, 1].map(axis =>
    vertices.reduce((sum, vertex) => sum + vertex.point[axis], 0) / vertices.length
  );
  const angle = ({point}) => Math.atan2(point[1] - center[1], point[0] - center[0]);
  const ordered = [...vertices].sort((a,b) => angle(a) - angle(b));
  const low=Math.min(0,...vertices.flatMap(v=>v.point));
  const high=Math.max(1,...vertices.flatMap(v=>v.point));
  const x=value=>31+120*(value-low)/(high-low);
  const y=value=>135-120*(value-low)/(high-low);
  const grid=Array.from({length:5},(_,i)=>{
    const value=low+i*(high-low)/4;
    return '<path d="M'+x(value)+' 15V135 M31 '+y(value)+'H151"/>';
  }).join('');
  const corners = ordered.map(({point}) => x(point[0]) + ',' + y(point[1])).join(' ');
  return '<svg viewBox="0 0 180 165" role="img" aria-label="Feasible region with the continuous optimum marked at the maximizing corner">'+
    '<g fill="none" stroke="#d8e4e5" stroke-width=".8">'+grid+'</g>'+
    '<polygon points="'+corners+'" fill="#b0e2d9" stroke="#279185" stroke-width="1.8"/>'+
    '<path d="M'+x(0)+' 15V135 M31 '+y(0)+'H151" fill="none" stroke="#697e86"/>'+
    '<g font-family="system-ui" font-size="10" fill="#48626a"><text x="19" y="146">'+fmt(low)+'</text><text x="151" y="149" text-anchor="middle">'+fmt(high)+'</text><text x="22" y="18" text-anchor="end">'+fmt(high)+'</text><text x="160" y="139">'+variable[0]+'</text><text x="24" y="10">'+variable[1]+'</text></g>'+
    '<circle cx="'+x(optimum.point[0])+'" cy="'+y(optimum.point[1])+'" r="4.8" fill="#075f57" stroke="white" stroke-width="1.8"/></svg>';
}

function plotVertices(model) {
  if(model.variables.length!==2) return [];
  for(const cost of [[1,0],[-1,0],[0,1],[0,-1]]) {
    if(relaxation(model,[],cost).status!=='optimal') return [];
  }
  const rows=[...model.limits];
  if(!model.free[0]) rows.push([-1,0,0]);
  if(!model.free[1]) rows.push([0,-1,0]);
  const vertices=[];
  rows.forEach(([a,b,c],i)=>{
    for(const [d,e,f] of rows.slice(i+1)) {
      const det=a*e-b*d;
      if(Math.abs(det)<eps) continue;
      const x=(c*e-b*f)/det, y=(a*f-c*d)/det;
      if(rows.some(([u,v,w])=>u*x+v*y>w+eps)) continue;
      if(!vertices.some(p=>Math.abs(p.point[0]-x)<eps && Math.abs(p.point[1]-y)<eps))
        vertices.push({point:[x,y],z:model.offset+x*model.objective[0]+y*model.objective[1]});
    }
  });
  return vertices;
}
function showRootRelaxation(model) {
  const lp=relaxation(model), panel=document.querySelector('#root-relaxation');
  let body='<h2>Root LP relaxation</h2>';
  if(lp.status!=='optimal') {
    panel.innerHTML='<div class="lp-overview"><div>'+body+'<p>The continuous model is '+lp.status+'.</p></div></div>';
    return;
  }
  const metrics=[...lp.point,lp.z].map((v,i)=>'<span class="lp-value">'+(variable[i]||'z')+' '+lpNumber(v)+'</span>').join('');
  body+='<p>The continuous optimum gives '+(model.direction===1?'an upper':'a lower')+' bound on the objective.</p><div class="lp-values">'+metrics+'</div>';
  const vertices=plotVertices(model);
  const figure=vertices.length?'<figure>'+relaxationPlot(vertices,lp)+'<figcaption>Continuous optimum</figcaption></figure>':'';
  panel.innerHTML='<div class="lp-overview"><div class="lp-description">'+body+'</div>'+figure+'</div>';
  if(vertices.length) {
    const rows=vertices.sort((a,b)=>model.direction*(b.z-a.z)).map(v=>'<tr>'+[...v.point,v.z].map(n=>'<td>'+fmt(n)+'</td>').join('')+'</tr>').join('');
    panel.innerHTML+='<details class="lp-details"><summary>Compare feasible corners ('+vertices.length+')</summary><table><thead><tr><th>'+variable[0]+'</th><th>'+variable[1]+'</th><th>Objective z</th></tr></thead><tbody>'+rows+'</tbody></table></details>';
  }
}
