import { call, read } from './dom.ts';

/** A node and everything needed to put it back the way it was. */
export interface Snapshot {
  readonly node: Node;
  readonly value: string | null;
  readonly attributes: readonly Attr[];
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

/** Attributes that make an element load something. */
const LOADING = new Set(['src', 'srcdoc', 'srcset', 'href', 'data']);

export function takeSnapshot(node: Node): Snapshot {
  const element = isElement(node) ? node : undefined;
  return {
    node,
    value: read(node, 'nodeValue'),
    attributes: element
      ? Array.from(read(element, 'attributes'), copyAttribute)
      : [],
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
  attributes: readonly Attr[]
): void {
  // What loads a page goes last, so an iframe's sandbox applies to it.
  for (const loads of [false, true]) {
    setAttributes(
      element,
      attributes.filter((attribute) => isLoading(attribute) === loads)
    );
    // After setting, because dropping a srcdoc loads the src, and a new type
    // can copy what was typed into the value attribute.
    for (const attribute of [...read(element, 'attributes')]) {
      if (isLoading(attribute) === loads && !includes(attributes, attribute)) {
        call(
          element,
          'removeAttributeNS',
          attribute.namespaceURI,
          attribute.localName
        );
      }
    }
  }
}

function setAttributes(element: Element, attributes: readonly Attr[]): void {
  for (const attribute of attributes) {
    const current = [...read(element, 'attributes')].find((other) =>
      isSameName(attribute, other)
    );
    if (current?.value !== attribute.value) {
      // A copy, because setAttribute() rejects names the parser allows.
      call(element, 'setAttributeNodeNS', copyAttribute(attribute));
    }
  }
}

function isLoading({ localName }: Attr): boolean {
  return LOADING.has(localName);
}

function includes(attributes: readonly Attr[], other: Attr): boolean {
  return attributes.some((attribute) => isSameName(attribute, other));
}

function isSameName(a: Attr, b: Attr): boolean {
  return a.localName === b.localName && a.namespaceURI === b.namespaceURI;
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
