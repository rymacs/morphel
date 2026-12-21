import fc from 'fast-check';
import { read } from '../src/dom.ts';
import { Morphel } from '../src/index.ts';

// fast-check prints the seed with a failure. FUZZ_SEED=n reruns that failure or
// tries other cases, and FUZZ_RUNS=n sets how many.
const SEED = Number(process.env.FUZZ_SEED ?? 20_261_221);
const RUNS = Number(process.env.FUZZ_RUNS ?? 300);

const FIELDS = ['value', 'checked', 'selected', 'selectedIndex'];

const TAGS = ['p', 'b', 'div', 'svg', 'g', 'table', 'tr', 'iframe', 'x-a'];
const FORM_TAGS = ['form', 'input', 'textarea', 'select', 'option', 'button'];

const attribute = fc
  .tuple(
    fc.constantFrom(
      ...['class', 'id', 'type', 'name', 'value', 'checked', 'selected'],
      ...['multiple', '@click', 'xlink:href', 'href', 'content', 'sandbox']
    ),
    // Input types, and names a form would hide its own members behind.
    fc.constantFrom(
      ...['a', 'b', 'text', 'radio', 'checkbox', 'submit', 'range', 'hidden'],
      ...['remove', 'attributes', 'childNodes', 'parentNode']
    )
  )
  .map(([name, value]) => ` ${name}="${value}"`);

const { element } = fc.letrec<{ element: string; node: string }>((tie) => ({
  element: fc
    .tuple(
      fc.constantFrom(...TAGS, ...FORM_TAGS),
      fc.array(attribute, { maxLength: 3 }),
      fc.array(tie('node'), { maxLength: 4, size: 'max' })
    )
    .map(
      ([tag, attributes, children]) =>
        `<${tag}${attributes.join('')}>${children.join('')}</${tag}>`
    ),
  node: fc.oneof(
    { maxDepth: 3 },
    { weight: 1, arbitrary: fc.constantFrom('text', '<!--comment-->') },
    { weight: 3, arbitrary: tie('element') }
  ),
}));

const target = fc.oneof(
  { weight: 5, arbitrary: element },
  { weight: 1, arbitrary: fc.constantFrom('text', '<!--comment-->') }
);

/** Every node under `node` with all that restore() puts back. */
function stateOf(node: Node): unknown[] {
  const attributes = node instanceof Element ? read(node, 'attributes') : [];
  return [
    node,
    read(node, 'nodeValue'),
    Array.from(attributes, ({ name, value }) => `${name}=${value}`).sort(),
    FIELDS.map((name) => Reflect.get(node, name) as unknown).filter(
      (value) => !(value instanceof Object)
    ),
    Array.from(read(node, 'childNodes'), stateOf),
  ];
}

/** Whether both hold the same values, and the very same nodes. */
function isSame(a: unknown, b: unknown): boolean {
  if (!Array.isArray(a) || !Array.isArray(b)) return a === b;
  return a.length === b.length && a.every((item, i) => isSame(item, b[i]));
}

function tryMorph(morphel: Morphel, html: string): void {
  try {
    morphel.morph(html);
  } catch {
    // morphdom can't morph a form with a field named after some DOM members.
    // The changes it made before it threw still have to be undone.
  }
}

describe('restore()', () => {
  it(
    'puts back any element after any morphs',
    () => {
      fc.assert(
        fc.property(
          element,
          fc.array(target, { minLength: 1, maxLength: 3 }),
          (html, targets) => {
            const container = document.createElement('div');
            container.innerHTML = html;
            const original = container.firstElementChild;
            fc.pre(original !== null);
            const before = stateOf(container);

            const morphel = new Morphel(original);
            for (const next of targets) tryMorph(morphel, next);
            morphel.restore();

            return isSame(before, stateOf(container));
          }
        ),
        { seed: SEED, numRuns: RUNS }
      );
    },
    5000 + RUNS * 20
  );
});
