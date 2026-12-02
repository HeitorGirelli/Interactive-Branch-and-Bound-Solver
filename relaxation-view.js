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
  const maximum = Math.max(1, ...vertices.flatMap(vertex => vertex.point));
  const tick = Math.max(1, Math.ceil(maximum / 4));
  const bound = tick * 4;
  const x = value => 31 + 120 * value / bound;
  const y = value => 135 - 120 * value / bound;
  const grid = Array.from({length:5}, (_,i) => {
    const v = tick * i;
    return '<path d="M'+x(v)+' 15V135 M31 '+y(v)+'H151"/>';
  }).join('');
  const corners = ordered.map(({point}) => x(point[0]) + ',' + y(point[1])).join(' ');
  return '<svg viewBox="0 0 180 165" role="img" aria-label="Feasible region with the continuous optimum marked at the maximizing corner">'+
    '<g fill="none" stroke="#d8e4e5" stroke-width=".8">'+grid+'</g>'+
    '<polygon points="'+corners+'" fill="#b0e2d9" stroke="#279185" stroke-width="1.8"/>'+
    '<path d="M31 14V135H154" fill="none" stroke="#697e86"/>'+
    '<g font-family="system-ui" font-size="10" fill="#48626a"><text x="19" y="146">0</text><text x="151" y="149" text-anchor="middle">'+bound+'</text><text x="22" y="18" text-anchor="end">'+bound+'</text><text x="160" y="139">x₁</text><text x="24" y="10">x₂</text></g>'+
    '<circle cx="'+x(optimum.point[0])+'" cy="'+y(optimum.point[1])+'" r="4.8" fill="#075f57" stroke="white" stroke-width="1.8"/></svg>';
}

function showRootRelaxation(problem) {
  const vertices = feasibleVertices(problem, []);
  const optimum = bestVertex(vertices);
  const panel = document.querySelector('#root-relaxation');
  if (!optimum) {
    panel.textContent = 'The continuous model is infeasible.';
    return;
  }
  const solution = [...optimum.point, optimum.z];
  const labels = ['x₁', 'x₂', 'z'];
  const metrics = solution.map((value,i) =>
    '<span class="lp-value">'+labels[i]+' '+lpNumber(value)+'</span>'
  ).join('');
  const rows = [...vertices].sort((a,b) => b.z-a.z).map(({point,z}) =>
    '<tr><td>'+Number(point[0].toFixed(3))+'</td><td>'+Number(point[1].toFixed(3))+
    '</td><td>'+Number(z.toFixed(3))+'</td></tr>'
  ).join('');
  panel.innerHTML = '<div class="lp-overview"><div class="lp-description"><h2>Root LP relaxation</h2>'+
    '<p>Allowing fractional values gives an upper bound on the integer optimum.</p>'+
    '<div class="lp-values">'+metrics+'</div></div><figure>'+relaxationPlot(vertices,optimum)+
    '<figcaption><span></span>Continuous optimum</figcaption></figure></div>'+
    '<details class="lp-details"><summary>Compare feasible corners ('+vertices.length+')</summary>'+
    '<table><caption>Objective values at feasible corners, rounded to three decimals</caption><thead><tr><th>x₁</th><th>x₂</th><th>Objective z</th></tr></thead><tbody>'+rows+'</tbody></table></details>';
}
