const examples = [
  {objective:[8,11], limits:[[5,7,40],[4,2,24]]},
  {objective:[3,2], limits:[[2,1,7],[1,2,7]]},
  {objective:[5,4], limits:[[3,2,17],[1,3,13]]},
  {objective:[4,5], limits:[[2,3,19],[3,1,14]]}
];
const eps = 1e-8;
function feasibleVertices(problem, branches) {
  const lines = [...problem.limits, [-1,0,0], [0,-1,0], ...branches.map(b => {
    const sign = b.upper ? 1 : -1;
    return [b.axis === 0 ? sign : 0, b.axis === 1 ? sign : 0, sign*b.value];
  })];
  const vertices = [];
  lines.forEach(([a,b,c], i) => {
    for (const [d,e,f] of lines.slice(i+1)) {
      const det = a*e-b*d;
      if (Math.abs(det)<eps) continue;
      const x = (c*e-b*f)/det, y = (a*f-c*d)/det;
      if (lines.some(([p,q,r]) => p*x+q*y>r+eps)) continue;
      const z = problem.objective[0]*x+problem.objective[1]*y;
      if (!vertices.some(({point}) => Math.abs(point[0]-x)<eps && Math.abs(point[1]-y)<eps)) {
        vertices.push({point:[x,y],z});
      }
    }
  });
  return vertices;
}
function bestVertex(vertices) {
  return vertices.reduce((best, vertex) => !best || vertex.z > best.z + eps ? vertex : best, null);
}
function relaxation(problem, branches) {
  return bestVertex(feasibleVertices(problem, branches));
}
function search(problem,strategy) {
  const nodes=[], history=[];
  const integerObjective = problem.objective.every(Number.isInteger);
  let incumbent=null;
  function add(parent,branch) {
    const n={id:nodes.length,parent,depth:parent ? parent.depth+1 : 0, branches:parent ? [...parent.branches,branch] : [],children:[],status:'pending'};
    n.bound = parent?.bound ?? Infinity;
    nodes.push(n);
    if(parent) parent.children.push(n);
    return n;
  }
  add(null,null);
  function advance() {
    const open=nodes.filter(n=>n.status==='pending');
    if(strategy===1) open.sort((a,b)=>b.depth-a.depth || a.id-b.id);
    if(strategy===2) open.sort((a,b)=>b.bound-a.bound || a.id-b.id);
    const n=open[0];
    if(!n) return;
    function pruneByBound(source) {
      n.status = 'pruned';
      n.reason = source+' upper bound '+Number(n.bound.toFixed(4))+' cannot beat incumbent z = '+Number(incumbent.lp.z.toFixed(4))+' from Node '+incumbent.id+'.';
    }
    if (incumbent && n.bound <= incumbent.lp.z+eps) {
      pruneByBound('Inherited');
      history.push(n);
      return n;
    }
    n.lp=relaxation(problem,n.branches);
    if (n.lp) {
      const localBound = integerObjective ? Math.floor(n.lp.z+eps) : n.lp.z;
      n.bound = Math.min(n.bound, localBound);
    }
    if(!n.lp) {n.bound=-Infinity;n.status='pruned';n.reason='The LP relaxation is infeasible. This branch contains no feasible integer points.';}
    else if(incumbent && n.bound<=incumbent.lp.z+eps) {pruneByBound(integerObjective?'Integer':'LP');}
    else {
      const axis=n.lp.point.findIndex(v=>Math.abs(Math.round(v)-v)>eps);
      if(axis===-1) {n.status='integer';incumbent=n;n.reason='Both variables are integers. This solution becomes the incumbent.';}
      else {
        n.status='branched';n.axis=axis;
        const v=n.lp.point[axis];
        add(n,{axis,upper:true,value:Math.floor(v)});
        add(n,{axis,upper:false,value:Math.ceil(v)});
      }
    }
    history.push(n);
    return n;
  }
  return {nodes,history,advance,get incumbent(){return incumbent;}};
}
