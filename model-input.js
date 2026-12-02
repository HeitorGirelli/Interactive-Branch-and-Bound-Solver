const assignment = {
  sense: 'max', objective: '8x1 + 11x2',
  constraints: '5x1 + 7x2 <= 40\n4x1 + 2x2 <= 24',
  restrictions: 'integer x1, x2'
};

function parseModel(input) {
  const names = new Set();
  const normalize = text => text.replace(/[₀-₉]/g, digit => '₀₁₂₃₄₅₆₇₈₉'.indexOf(digit))
    .replace(/x_(\d+)/gi, 'x$1').replace(/−/g, '-').replace(/≤/g, '<=').replace(/≥/g, '>=').trim();
  function expression(text) {
    const terms = new Map();
    let constant = 0, rest = normalize(text), first = true;
    if (!rest) throw Error('Enter a linear expression.');
    while (rest) {
      const sign = rest[0] === '-' ? -1 : 1;
      if (/^[+-]/.test(rest)) rest = rest.slice(1).trimStart();
      else if (!first) throw Error('Separate terms with + or −.');
      const number = rest.match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
      if (number) rest = rest.slice(number[0].length).trimStart();
      const product = number && rest.startsWith('*');
      if (product) rest = rest.slice(1).trimStart();
      const name = rest.match(/^[a-zA-Z][a-zA-Z0-9_]*/)?.[0];
      const value = sign * (number ? Number(number[0]) : 1);
      if (!Number.isFinite(value)) throw Error('Use finite numeric coefficients.');
      if (name) {
        rest = rest.slice(name.length).trimStart();
        names.add(name);
        terms.set(name, (terms.get(name) || 0) + value);
      } else if (number && !product) constant += value;
      else throw Error('Use linear terms such as 3x1 or −2y.');
      first = false;
    }
    return {terms, constant};
  }
  const objective = expression(input.objective.replace(/^\s*z\s*=\s*/i,''));
  const rows = [], types = new Map(), free = new Set();
  function constraint(line) {
    const parts = normalize(line).split(/(<=|>=|=)/);
    if (![3,5].includes(parts.length)) throw Error('Use <=, >= or = between expressions.');
    for (let i=0; i+2<parts.length; i+=2) {
      rows.push({left:expression(parts[i]), relation:parts[i+1], right:expression(parts[i+2])});
    }
  }
  function readLines(field, allowDomain) {
    input[field].split(/[\n;]/).forEach((raw,i) => {
      const line=normalize(raw);
      if (!line) return;
      try {
        const domain = allowDomain && line.match(/^(integer|binary|continuous|free)\s+(.+)$/i);
        if (!domain) return constraint(line);
        const type=domain[1].toLowerCase();
        for(const name of domain[2].split(/[\s,]+/)) {
          if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) throw Error('Enter a variable name after the domain.');
          names.add(name);
          if (type==='free') free.add(name);
          else {
            if (types.has(name) && types.get(name)!==type) throw Error('Conflicting domains for '+name+'.');
            types.set(name,type);
          }
        }
      } catch(error) { throw Error(field+' line '+(i+1)+': '+error.message); }
    });
  }
  readLines('constraints',false);
  readLines('restrictions',true);
  if (!names.size) throw Error('Include at least one variable.');
  const variables=[...names];
  const objectiveCoeffs=variables.map(name=>objective.terms.get(name)||0);
  const domains=variables.map(name=>types.get(name)||'continuous');
  const limits=[];
  for(const row of rows) {
    const coefficients=variables.map(name=>(row.left.terms.get(name)||0)-(row.right.terms.get(name)||0));
    const rhs=row.right.constant-row.left.constant;
    if(row.relation!=='>=') limits.push([...coefficients,rhs]);
    if(row.relation!=='<=') limits.push([...coefficients.map(c=>-c),-rhs]);
  }
  variables.forEach((name,i)=>{
    if(domains[i]==='binary') {
      if(free.has(name)) throw Error('A binary variable cannot be free.');
      limits.push([...variables.map((_,j)=>Number(i===j)),1]);
    }
  });
  return {variables,domains,free:variables.map(n=>free.has(n)),objective:objectiveCoeffs,
    offset:objective.constant, direction:input.sense==='min'?-1:1, limits, input:{...input}};
}
