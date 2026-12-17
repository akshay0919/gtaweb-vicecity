/**
 * Lightweight, safe Python-3 subset transpiler & bounded evaluator for
 * Level 2: The Tech Heist client-side mission verification.
 * Supports standard indentation blocks, `def`, `for ... in range(...)`,
 * `for ... in arr`, `while`, `if`/`elif`/`else`, `return`, `print`,
 * `len`, `max`, `min`, `sum`, `abs`, and common Python operators.
 */

const BLOCK_HEADER_RE = /^(def|for|while|if|elif|else)\b/;

function stripPythonComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    const prev = i > 0 ? line[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble) {
      return line.slice(0, i);
    }
  }
  return line;
}

function splitTopLevelArgs(input: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const prev = i > 0 ? input[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth--;
      else if (ch === ',' && depth === 0) {
        parts.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function splitTopLevelTernary(
  expr: string
): { truePart: string; cond: string; falsePart: string } | null {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let ifPos = -1;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    const prev = i > 0 ? expr[i - 1] : '';
    if (ch === "'" && !inDouble && prev !== '\\') inSingle = !inSingle;
    else if (ch === '"' && !inSingle && prev !== '\\') inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') depth--;
      else if (depth === 0) {
        if (
          ifPos === -1 &&
          expr.slice(i, i + 2) === 'if' &&
          (i === 0 || !/[A-Za-z0-9_]/.test(expr[i - 1])) &&
          !/[A-Za-z0-9_]/.test(expr[i + 2] ?? '')
        ) {
          ifPos = i;
          i++;
        } else if (
          ifPos !== -1 &&
          expr.slice(i, i + 4) === 'else' &&
          (i === 0 || !/[A-Za-z0-9_]/.test(expr[i - 1])) &&
          !/[A-Za-z0-9_]/.test(expr[i + 4] ?? '')
        ) {
          const truePart = expr.slice(0, ifPos).trim();
          const cond = expr.slice(ifPos + 2, i).trim();
          const falsePart = expr.slice(i + 4).trim();
          if (truePart && cond && falsePart) {
            return { truePart, cond, falsePart };
          }
          return null;
        }
      }
    }
  }
  return null;
}

function translateExpr(expr: string): string {
  const ternary = splitTopLevelTernary(expr);
  if (ternary) {
    return `((${translateExpr(ternary.cond)}) ? (${translateExpr(ternary.truePart)}) : (${translateExpr(ternary.falsePart)}))`;
  }

  // Replace Python tokens outside string literals
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let j = i + 1;
      while (j < expr.length && (expr[j] !== quote || expr[j - 1] === '\\')) {
        j++;
      }
      tokens.push(expr.slice(i, j + 1));
      i = j + 1;
      continue;
    }

    // Two-char integer division // -> / wrapped via __idiv? Handle simple a // b cleanly via Math.floor when safe, or replace //
    if (expr.slice(i, i + 2) === '//') {
      tokens.push(' /*idiv*/ / ');
      i += 2;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      const word = expr.slice(i, j);
      if (word === 'and') tokens.push('&&');
      else if (word === 'or') tokens.push('||');
      else if (word === 'not') tokens.push('!');
      else if (word === 'True') tokens.push('true');
      else if (word === 'False') tokens.push('false');
      else if (word === 'None') tokens.push('null');
      else if (word === 'len') tokens.push('__len');
      else if (word === 'max') tokens.push('Math.max');
      else if (word === 'min') tokens.push('Math.min');
      else if (word === 'sum') tokens.push('__sum');
      else if (word === 'abs') tokens.push('Math.abs');
      else if (word === 'range') tokens.push('__range');
      else if (word === 'print') tokens.push('__print');
      else if (word === 'int') tokens.push('Math.trunc');
      else tokens.push(word);
      i = j;
      continue;
    }

    if (expr.slice(i, i + 2) === '==' && expr[i + 2] !== '=') {
      tokens.push('===');
      i += 2;
      continue;
    }
    if (expr.slice(i, i + 2) === '!=' && expr[i + 2] !== '=') {
      tokens.push('!==');
      i += 2;
      continue;
    }

    tokens.push(ch);
    i++;
  }

  let out = tokens.join('');
  // Handle basic a /*idiv*/ / b expressions -> Math.floor((a) / (b))
  out = out.replace(
    /([A-Za-z0-9_.)\]]+)\s*\/\*idiv\*\/\s*\/\s*([A-Za-z0-9_.(\[]+)/g,
    'Math.floor(($1) / ($2))'
  );
  return out;
}

function findUnassignedIdentifiers(expr: string, declared: Set<string>): string[] {
  const allowed = new Set([
    'true',
    'false',
    'null',
    'Math',
    'Array',
    'Number',
    'String',
    'Boolean',
    '__len',
    '__sum',
    '__range',
    '__print',
    '__steps',
    '__maxSteps',
    '__tick',
  ]);
  const unknown: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      while (i < expr.length && (expr[i] !== quote || expr[i - 1] === '\\')) i++;
      i++;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i + 1;
      while (j < expr.length && /[A-Za-z0-9_]/.test(expr[j])) j++;
      const word = expr.slice(i, j);
      const prevChar = i > 0 ? expr[i - 1] : '';
      if (prevChar !== '.' && !declared.has(word) && !allowed.has(word)) {
        unknown.push(word);
      }
      i = j;
      continue;
    }
    i++;
  }
  return unknown;
}

interface TranspileResult {
  jsCode: string;
  hasLoopOrSum: boolean;
}

export function transpilePythonSubset(source: string): TranspileResult {
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const indentStack: number[] = [0];
  const scopeKindStack: boolean[] = [false];
  const scopeStack: Set<string>[] = [new Set<string>()];
  const jsLines: string[] = [];
  let expectIndent = false;
  let pendingScopeParams: string[] | null = null;
  let hasLoopOrSum = false;

  const currentDeclared = () => {
    const merged = new Set<string>();
    scopeStack.forEach((s) => s.forEach((v) => merged.add(v)));
    return merged;
  };

  for (let lineIdx = 0; lineIdx < rawLines.length; lineIdx++) {
    const clean = stripPythonComment(rawLines[lineIdx]).replace(/\t/g, '    ');
    if (!clean.trim()) continue;

    const indent = clean.length - clean.trimStart().length;
    const trimmed = clean.trim();

    if (expectIndent) {
      if (indent <= indentStack[indentStack.length - 1]) {
        throw new Error(`IndentationError on line ${lineIdx + 1}: expected an indented block.`);
      }
      indentStack.push(indent);
      if (pendingScopeParams !== null) {
        scopeKindStack.push(true);
        scopeStack.push(new Set<string>(pendingScopeParams));
        pendingScopeParams = null;
      } else {
        scopeKindStack.push(false);
      }
      expectIndent = false;
    } else {
      while (indent < indentStack[indentStack.length - 1]) {
        indentStack.pop();
        if (scopeKindStack.pop()) {
          scopeStack.pop();
        }
        jsLines.push('}');
      }
      if (indent !== indentStack[indentStack.length - 1]) {
        throw new Error(`IndentationError on line ${lineIdx + 1}: unexpected indentation.`);
      }
    }

    if (/\bsum\s*\(/.test(trimmed)) {
      hasLoopOrSum = true;
    }

    // Compound statement checks
    if (BLOCK_HEADER_RE.test(trimmed)) {
      if (!trimmed.endsWith(':')) {
        throw new Error(`SyntaxError on line ${lineIdx + 1}: missing ':' at end of statement.`);
      }
      const header = trimmed.slice(0, -1).trim();

      if (header.startsWith('def ')) {
        const match = header.match(/^def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)$/);
        if (!match) {
          throw new Error(`SyntaxError on line ${lineIdx + 1}: invalid function definition.`);
        }
        const fnName = match[1];
        const params = splitTopLevelArgs(match[2]).filter(Boolean);
        scopeStack[scopeStack.length - 1].add(fnName);
        jsLines.push(`function ${fnName}(${params.join(', ')}) {`);
        expectIndent = true;
        pendingScopeParams = params;
        continue;
      }

      if (header.startsWith('for ')) {
        hasLoopOrSum = true;
        const match = header.match(/^for\s+([A-Za-z_][A-Za-z0-9_]*)\s+in\s+(.+)$/);
        if (!match) {
          throw new Error(`SyntaxError on line ${lineIdx + 1}: invalid for-loop syntax.`);
        }
        const loopVar = match[1];
        const iterRaw = match[2].trim();
        const rangeMatch = iterRaw.match(/^range\((.+)\)$/);

        scopeStack[scopeStack.length - 1].add(loopVar);

        if (rangeMatch) {
          const args = splitTopLevelArgs(rangeMatch[1]).map(translateExpr);
          if (args.length < 1 || args.length > 3) {
            throw new Error(`TypeError on line ${lineIdx + 1}: invalid range() arguments.`);
          }
          args.forEach((a) => {
            const unk = findUnassignedIdentifiers(a, currentDeclared());
            if (unk.length > 0) {
              throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
            }
          });
          const start = args.length === 1 ? '0' : args[0];
          const stop = args.length === 1 ? args[0] : args[1];
          const step = args.length === 3 ? args[2] : '1';
          jsLines.push(
            `for (let ${loopVar} = (${start}); (${step}) >= 0 ? ${loopVar} < (${stop}) : ${loopVar} > (${stop}); ${loopVar} += (${step})) { __tick();`
          );
        } else {
          const iterJs = translateExpr(iterRaw);
          const unk = findUnassignedIdentifiers(iterJs, currentDeclared());
          if (unk.length > 0) {
            throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
          }
          jsLines.push(`for (const ${loopVar} of (${iterJs})) { __tick();`);
        }
        expectIndent = true;
        continue;
      }

      if (header.startsWith('while ')) {
        hasLoopOrSum = true;
        const condJs = translateExpr(header.slice(6).trim());
        const unk = findUnassignedIdentifiers(condJs, currentDeclared());
        if (unk.length > 0) {
          throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
        }
        jsLines.push(`while (${condJs}) { __tick();`);
        expectIndent = true;
        continue;
      }

      if (header.startsWith('if ')) {
        const condJs = translateExpr(header.slice(3).trim());
        const unk = findUnassignedIdentifiers(condJs, currentDeclared());
        if (unk.length > 0) {
          throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
        }
        jsLines.push(`if (${condJs}) {`);
        expectIndent = true;
        continue;
      }

      if (header.startsWith('elif ')) {
        const condJs = translateExpr(header.slice(5).trim());
        const unk = findUnassignedIdentifiers(condJs, currentDeclared());
        if (unk.length > 0) {
          throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
        }
        jsLines.push(`else if (${condJs}) {`);
        expectIndent = true;
        continue;
      }

      if (header === 'else') {
        jsLines.push('else {');
        expectIndent = true;
        continue;
      }
    }

    if (expectIndent) {
      throw new Error(`IndentationError on line ${lineIdx + 1}: expected an indented block.`);
    }

    if (trimmed === 'pass') {
      jsLines.push(';');
      continue;
    }
    if (trimmed === 'break' || trimmed === 'continue') {
      jsLines.push(`${trimmed};`);
      continue;
    }
    if (trimmed === 'return' || trimmed.startsWith('return ')) {
      const val = trimmed === 'return' ? '' : translateExpr(trimmed.slice(7).trim());
      if (val) {
        const unk = findUnassignedIdentifiers(val, currentDeclared());
        if (unk.length > 0) {
          throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
        }
      }
      jsLines.push(`return ${val};`);
      continue;
    }

    // Compound assignment (+=, -=, *=) or simple assignment (=)
    const compAssign = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*(\+=|-=|\*=)\s*(.+)$/);
    if (compAssign) {
      const target = compAssign[1];
      const op = compAssign[2];
      const rhsJs = translateExpr(compAssign[3]);
      if (!currentDeclared().has(target)) {
        throw new Error(`NameError on line ${lineIdx + 1}: name '${target}' is not defined.`);
      }
      const unk = findUnassignedIdentifiers(rhsJs, currentDeclared());
      if (unk.length > 0) {
        throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
      }
      jsLines.push(`${target} ${op} ${rhsJs};`);
      continue;
    }

    // Tuple / simultaneous assignment (e.g. count, maximum = 0, 0)
    const tupleAssign = trimmed.match(
      /^([A-Za-z_][A-Za-z0-9_]*(?:\s*,\s*[A-Za-z_][A-Za-z0-9_]*)+)\s*=(?!=)\s*(.+)$/
    );
    if (tupleAssign) {
      const targets = tupleAssign[1].split(',').map((t) => t.trim());
      const rhsParts = splitTopLevelArgs(tupleAssign[2]).map(translateExpr);
      if (targets.length !== rhsParts.length) {
        throw new Error(`ValueError on line ${lineIdx + 1}: unpacked tuple size mismatch.`);
      }
      rhsParts.forEach((r) => {
        const unk = findUnassignedIdentifiers(r, currentDeclared());
        if (unk.length > 0) {
          throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
        }
      });
      const newVars = targets.filter((t) => !currentDeclared().has(t));
      newVars.forEach((t) => scopeStack[scopeStack.length - 1].add(t));
      if (newVars.length > 0) {
        jsLines.push(`var ${newVars.join(', ')};`);
      }
      jsLines.push(`[${targets.join(', ')}] = [${rhsParts.join(', ')}];`);
      continue;
    }

    const simpleAssign = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=(?!=)\s*(.+)$/);
    if (simpleAssign) {
      const target = simpleAssign[1];
      const rhsJs = translateExpr(simpleAssign[2]);
      const unk = findUnassignedIdentifiers(rhsJs, currentDeclared());
      if (unk.length > 0) {
        throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
      }
      if (currentDeclared().has(target)) {
        jsLines.push(`${target} = ${rhsJs};`);
      } else {
        scopeStack[scopeStack.length - 1].add(target);
        jsLines.push(`var ${target} = ${rhsJs};`);
      }
      continue;
    }

    // Expression statement (e.g. print(...))
    const exprJs = translateExpr(trimmed);
    const unk = findUnassignedIdentifiers(exprJs, currentDeclared());
    if (unk.length > 0) {
      throw new Error(`NameError on line ${lineIdx + 1}: name '${unk[0]}' is not defined.`);
    }
    jsLines.push(`${exprJs};`);
  }

  if (expectIndent) {
    throw new Error('IndentationError: expected an indented block before end of file.');
  }
  while (indentStack.length > 1) {
    indentStack.pop();
    if (scopeKindStack.pop()) {
      scopeStack.pop();
    }
    jsLines.push('}');
  }

  return { jsCode: jsLines.join('\n'), hasLoopOrSum };
}

export function runPythonScript(
  source: string,
  maxSteps = 200000
): { outputs: string[]; hasLoopOrSum: boolean } {
  const { jsCode, hasLoopOrSum } = transpilePythonSubset(source);
  const outputs: string[] = [];
  const prelude = `
    let __steps = 0;
    const __tick = () => {
      if (++__steps > ${maxSteps}) {
        throw new Error('Time limit exceeded: solution is not O(N) or contains an infinite loop.');
      }
    };
    const __len = (x) => x.length;
    const __sum = (x) => {
      let s = 0;
      for (const v of x) { __tick(); s += v; }
      return s;
    };
    const __range = (a, b, step = 1) => {
      const start = b === undefined ? 0 : a;
      const stop = b === undefined ? a : b;
      const res = [];
      for (let k = start; step >= 0 ? k < stop : k > stop; k += step) {
        __tick();
        res.push(k);
      }
      return res;
    };
    const __print = (...args) => {
      __outputs.push(args.map((v) => String(v)).join(' '));
    };
  `;

  const runner = new Function('__outputs', `${prelude}\n${jsCode}`);
  runner(outputs);
  return { outputs, hasLoopOrSum };
}

export function compilePythonFunction<TArgs extends unknown[], TReturn>(
  source: string,
  fnName: string,
  maxStepsPerCall = 120000
): (...args: TArgs) => TReturn {
  const { jsCode } = transpilePythonSubset(source);
  const prelude = `
    let __steps = 0;
    const __tick = () => {
      if (++__steps > ${maxStepsPerCall}) {
        throw new Error('Time limit exceeded: expected O(N) time complexity (avoid nested loops).');
      }
    };
    const __len = (x) => x.length;
    const __sum = (x) => {
      let s = 0;
      for (const v of x) { __tick(); s += v; }
      return s;
    };
    const __range = (a, b, step = 1) => {
      const start = b === undefined ? 0 : a;
      const stop = b === undefined ? a : b;
      const res = [];
      for (let k = start; step >= 0 ? k < stop : k > stop; k += step) {
        __tick();
        res.push(k);
      }
      return res;
    };
    const __print = () => {};
  `;

  const factory = new Function(
    `${prelude}\n${jsCode}\nif (typeof ${fnName} !== 'function') { throw new Error('Function ${fnName} not found.'); }\nreturn (...args) => { __steps = 0; return ${fnName}(...args); };`
  );
  return factory() as (...args: TArgs) => TReturn;
}
