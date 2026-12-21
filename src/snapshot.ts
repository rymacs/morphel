import { call, read } from './dom.ts';

/** A node and everything needed to put it back the way it was. */
export interface Snapshot {
  readonly node: Node;
  readonly value: string | null;
  /** By name and namespace, in the order they are put back. */
  readonly attributes: ReadonlyMap<string, Attr>;
  readonly children: readonly Snapshot[];
  readonly fields: readonly (readonly [name: string, value: unknown])[];
}

/** What a user changes in a form field, which no attribute or child shows. */
const FIELDS = new Map<string, readonly string[]>([
  ['input', ['value', 'checked']],
  ['textarea', ['value']],
  ['option', ['selected']],
  ['select', ['selectedIndex']],
]);

/**
 * Attributes that make an element load something, put back after the others so
 * that an iframe's sandbox applies to its page and only a real refresh reads
 * its content. A srcdoc comes first, because it stops the src from loading.
 */
const LOADING = ['srcdoc', 'src', 'srcset', 'href', 'data', 'content'];

/** Attributes that apply to a frame's page only when it loads. */
const FRAME_LIMITS = [
  'sandbox',
  'allow',
  'allowfullscreen',
  'csp',
  'credentialless',
];

export function takeSnapshot(node: Node): Snapshot {
  const element = isElement(node) ? node : undefined;
  return {
    node,
    value: read(node, 'nodeValue'),
    attributes: element ? copyAttributes(element) : new Map(),
    children: Array.from(read(node, 'childNodes'), takeSnapshot),
    fields: element ? readFields(element) : [],
  };
}

/** Changes only what differs, so untouched nodes never leave the page. */
export function restoreNodes(snapshot: Snapshot): void {
  const { node, value, attributes, children } = snapshot;
  if (read(node, 'nodeValue') !== value) node.nodeValue = value;
  if (isElement(node)) restoreAttributes(node, attributes);
  // Children first, so each one goes back in the page already restored.
  children.forEach(restoreNodes);
  restoreChildren(
    node,
    children.map((child) => child.node)
  );
}

/**
 * Run once every node is back, because a select's choice depends on its options
 * and a radio button's on the rest of its group.
 */
export function restoreFields({ node, children, fields }: Snapshot): void {
  children.forEach(restoreFields);
  for (const [name, field] of fields) {
    if (Reflect.get(node, name) !== field) Reflect.set(node, name, field);
  }
}

// Not instanceof, which fails for an element from an iframe.
function isElement(node: Node): node is Element {
  return read(node, 'nodeType') === 1;
}

function copyAttribute(attribute: Attr): Attr {
  return attribute.cloneNode() as Attr;
}

function copyAttributes(element: Element): Map<string, Attr> {
  const attributes = [...attributesOf(element)].sort(
    ([, a], [, b]) =>
      LOADING.indexOf(a.localName) - LOADING.indexOf(b.localName)
  );
  return new Map(
    attributes.map(([key, attribute]) => [key, copyAttribute(attribute)])
  );
}

function attributesOf(element: Element): Map<string, Attr> {
  return new Map(
    Array.from(read(element, 'attributes'), (attribute) => [
      `${attribute.localName} ${attribute.namespaceURI ?? ''}`,
      attribute,
    ])
  );
}

function readFields(element: Element): Snapshot['fields'] {
  const names = FIELDS.get(read(element, 'localName')) ?? [];
  return names
    .filter((name) => name !== 'value' || !isFileInput(element))
    .map((name) => [name, Reflect.get(element, name)] as const);
}

// Setting the value of a file input throws unless it's empty.
function isFileInput(element: Element): boolean {
  return Reflect.get(element, 'type') === 'file';
}

function restoreAttributes(
  element: Element,
  originals: ReadonlyMap<string, Attr>
): void {
  const current = attributesOf(element);
  function changed(name: string): boolean {
    const key = `${name} `;
    return current.get(key)?.value !== originals.get(key)?.value;
  }
  const reloads = FRAME_LIMITS.some(changed);
  // A meta must not turn into a refresh while it has the target's content.
  if (changed('content')) call(element, 'removeAttribute', 'content');
  for (const loads of [false, true]) {
    setAttributes(element, originals, loads, reloads);
    // After setting, because dropping a srcdoc loads the src, and a new type
    // can copy what was typed into the value attribute.
    for (const [key, attribute] of attributesOf(element)) {
      if (isLoading(attribute) === loads && !originals.has(key)) {
        const { namespaceURI, localName } = attribute;
        call(element, 'removeAttributeNS', namespaceURI, localName);
      }
    }
  }
}

function setAttributes(
  element: Element,
  originals: ReadonlyMap<string, Attr>,
  loads: boolean,
  reloads: boolean
): void {
  const current = attributesOf(element);
  for (const [key, original] of originals) {
    if (isLoading(original) !== loads) continue;
    const isSame = current.get(key)?.value === original.value;
    if (isSame && !(loads && reloads)) continue;
    // Not setAttribute(), which rejects some names the parser allows. A copy,
    // so a later morph can't change the snapshot.
    call(element, 'setAttributeNodeNS', copyAttribute(original));
  }
}

function isLoading({ localName }: Attr): boolean {
  return LOADING.includes(localName);
}

function restoreChildren(parent: Node, children: readonly Node[]): void {
  const originals = new Set(children);
  for (const child of [...read(parent, 'childNodes')]) {
    if (!originals.has(child)) call(parent, 'removeChild', child);
  }
  let next = read(parent, 'firstChild');
  for (const child of children) {
    if (child === next) next = read(next, 'nextSibling');
    else call(parent, 'insertBefore', child, next);
  }
}
