const eps = 1e-9;

// A two-phase simplex tableau solves max c·x with Ax ≤ b and x ≥ 0.
// The last two rows carry the original and auxiliary objectives.
function simplex(rows, objective) {
  const m=rows.length, n=objective.length, rhs=n+1;
  const basis=rows.map((_,i)=>n+i);
  const columns=[...objective.keys(),-1];
  const table=Array.from({length:m+2},()=>Array(n+2).fill(0));
  rows.forEach((row,i)=>{
    row.slice(0,n).forEach((v,j)=>table[i][j]=v);
    table[i][n]=-1;
    table[i][rhs]=row[n];
  });
  objective.forEach((v,j)=>table[m][j]=-v);
  table[m+1][n]=1;
  function pivot(i,j) {
    const divisor=table[i][j];
    for(let r=0;r<m+2;r++) {
      if(r===i) continue;
      const factor=table[r][j]/divisor;
      for(let k=0;k<=rhs;k++) if(k!==j) table[r][k]-=table[i][k]*factor;
      table[r][j]=-factor;
    }
    for(let k=0;k<=rhs;k++) if(k!==j) table[i][k]/=divisor;
    table[i][j]=1/divisor;
    [basis[i],columns[j]]=[columns[j],basis[i]];
  }
  function optimize(costRow) {
    for (;;) {
      let enter=-1, leave=-1;
      for(let j=0;j<=n;j++) {
        if(columns[j]===-1 || table[costRow][j]>=-eps) continue;
        if(enter<0 || columns[j]<columns[enter]) enter=j;
      }
      if(enter<0) return true;
      for(let i=0;i<m;i++) {
        if(table[i][enter]<=eps) continue;
        const ratio=table[i][rhs]/table[i][enter];
        const best=leave<0?Infinity:table[leave][rhs]/table[leave][enter];
        if(ratio<best-eps || (Math.abs(ratio-best)<=eps && basis[i]<basis[leave])) leave=i;
      }
      if(leave<0) return false;
      pivot(leave,enter);
    }
  }
  const lowest=rows.reduce((i,_,k)=>table[k][rhs]<table[i][rhs]?k:i,0);
  if(m && table[lowest][rhs]<-eps) {
    pivot(lowest,n);
    if(!optimize(m+1) || table[m+1][rhs]<-eps) return {status:'infeasible'};
    const artificial=basis.indexOf(-1);
    if(artificial>=0) {
      const j=columns.findIndex((_,k)=>Math.abs(table[artificial][k])>eps);
      if(j>=0) pivot(artificial,j);
    }
  }
  const finite=optimize(m);
  const point=Array(n).fill(0);
  basis.forEach((v,i)=>{if(v>=0 && v<n) point[v]=table[i][rhs];});
  return {status:finite?'optimal':'unbounded',point};
}

function relaxation(model,branches=[],cost=model.objective) {
  const rows=[...model.limits];
  for(const branch of branches) {
    const sign=branch.upper?1:-1;
    rows.push([...cost.map((_,i)=>i===branch.axis?sign:0),sign*branch.value]);
  }
  // A free variable is represented by the difference of two nonnegative columns.
  const freeAxes=model.variables.map((_,i)=>i).filter(i=>model.free[i]);
  const expand=values=>[...values,...freeAxes.map(i=>-values[i])];
  const lp=simplex(rows.map(row=>[...expand(row.slice(0,-1)),row.at(-1)]),
    expand(cost).map(c=>model.direction*c));
  if(!lp.point) return lp;
  const point=lp.point.slice(0,cost.length);
  freeAxes.forEach((axis,j)=>point[axis]-=lp.point[cost.length+j]);
  return {status:lp.status,point,z:model.offset+cost.reduce((sum,c,i)=>sum+c*point[i],0)};
}

function search(model) {
  const nodes=[],history=[];
  let incumbent=null,halt='';
  const integerValue=Number.isInteger(model.offset) && model.objective.every((v,i)=>
    v===0 || (model.domains[i]!=='continuous' && Number.isInteger(v)));
  function add(parent,branch) {
    const node={id:nodes.length,parent,depth:parent?parent.depth+1:0,
      branches:parent?[...parent.branches,branch]:[],children:[],status:'pending',bound:parent?.bound??Infinity};
    nodes.push(node);
    if(parent) parent.children.push(node);
  }
  add(null);
  function advance() {
    if(halt) return;
    const node=nodes[history.length]; // Appending both children keeps the queue in breadth-first order.
    if(!node) return;
    const cutoff=incumbent?model.direction*incumbent.lp.z:-Infinity;
    if(node.bound<=cutoff+eps) {
      node.status='pruned';node.reason='The inherited bound cannot improve the incumbent.';
    } else {
      const lp=relaxation(model,node.branches);
      if(lp.status==='infeasible') {
        node.status='pruned';node.bound=-Infinity;node.reason='The LP relaxation is infeasible.';
      } else {
        const axis=lp.point.findIndex((v,i)=>model.domains[i]!=='continuous' && Math.abs(v-Math.round(v))>eps);
        if(lp.status==='unbounded') {
          node.status='unbounded';
          halt=axis<0?'Unbounded objective':'Unbounded LP relaxation · integer optimum undetermined';
          node.reason=halt;
        } else {
          node.lp=lp;
          const score=model.direction*lp.z;
          node.bound=Math.min(node.bound,integerValue?Math.floor(score+eps):score);
          if(node.bound<=cutoff+eps) {
            node.status='pruned';node.reason='This node’s bound cannot improve the incumbent.';
          } else if(axis<0) {
            node.status='integer';incumbent=node;
            node.reason='The relaxation satisfies all variable restrictions and becomes the incumbent.';
          } else {
            node.status='branched';node.axis=axis;
            add(node,{axis,upper:true,value:Math.floor(lp.point[axis])});
            add(node,{axis,upper:false,value:Math.ceil(lp.point[axis])});
          }
        }
      }
    }
    history.push(node);
    if(history.length>=1000 && nodes.length>history.length && !halt) halt='Node limit reached · optimum unproven';
    return node;
  }
  return {nodes,history,advance,get incumbent(){return incumbent;},get halt(){return halt;}};
}
