import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInThisContext } from 'node:vm';
import ts from 'typescript';
import * as library from '../src/index.ts';

const FILES = ['README.md'];

/** Docs with no samples, checked so one added later doesn't go unrun. */
const PROSE = ['CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md'];

/** A fenced js or ts block. */
const BLOCK = /^```(?:js|ts)\n([\s\S]*?)^```$/gm;
/** `expression; // => value` asserts what the expression gives. */
const RESULT = /;?\s*\/\/ => /;

interface Sample {
  code: string;
  /** The line of each assertion, which must run. */
  checks: number[];
}

function blocks(file: string): RegExpExecArray[] {
  const text = readFileSync(resolve(import.meta.dirname, '..', file), 'utf8');
  return [...text.matchAll(BLOCK)];
}

function samples(file: string): [string, Sample][] {
  return blocks(file).map((match) => {
    const line = match.input.slice(0, match.index).split('\n').length;
    return [`${file}:${line}`, toSample(match[1], line + 1)];
  });
}

/** `code` with each assertion comment turned into a call that checks it. */
function toSample(code: string, firstLine: number): Sample {
  const checks: number[] = [];
  const lines = code.split('\n').map((text, index) => {
    const match = RESULT.exec(text);
    if (!match) return text;
    const line = firstLine + index;
    checks.push(line);
    const expected = text.slice(match.index + match[0].length);
    return `__equals(${line}, (${text.slice(0, match.index)}), (${expected}));`;
  });
  return { code: lines.join('\n'), checks };
}

function run({ code }: Sample): Set<number> {
  const ran = new Set<number>();
  const js = ts.transpile(code, {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  });
  function require(specifier: string): unknown {
    if (specifier !== 'morphel') throw new Error(`Can't load ${specifier}`);
    return { ...library, __esModule: true };
  }
  function equals(line: number, actual: unknown, expected: unknown): void {
    ran.add(line);
    expect(actual, `line ${line}`).toStrictEqual(expected);
  }
  const sample = runInThisContext(
    `(function (require, exports, __equals) {\n${js}\n})`
  ) as (...args: unknown[]) => void;
  sample(require, {}, equals);
  return ran;
}

describe.each(FILES)('%s', (file) => {
  const list = samples(file);

  it('has code samples', () => {
    expect(list.length).toBeGreaterThan(0);
  });

  it.each(list)('runs the sample at %s', (_, sample) => {
    const ran = run(sample);
    expect(sample.checks.filter((line) => !ran.has(line))).toEqual([]);
  });
});

describe.each(PROSE)('%s', (file) => {
  it('has no code samples', () => {
    expect(blocks(file)).toEqual([]);
  });
});
