import morphdom from 'morphdom';
import { call, nodeTypeOf, read } from './dom.ts';
import {
  restoreFields,
  restoreNodes,
  takeSnapshot,
  type Snapshot,
} from './snapshot.ts';

const ELEMENT = 1;
const TEXT = 3;
const COMMENT = 8;
const FRAGMENT = 11;

/** The options `morph()` passes on to morphdom. */
export interface MorphOptions {
  getNodeKey?: (node: Node) => unknown;
  onBeforeNodeAdded?: (node: Node) => false | Node;
  onNodeAdded?: (node: Node) => void;
  onBeforeElUpdated?: (fromEl: HTMLElement, toEl: HTMLElement) => boolean;
  onElUpdated?: (el: HTMLElement) => void;
  onBeforeNodeDiscarded?: (node: Node) => boolean;
  onNodeDiscarded?: (node: Node) => void;
  onBeforeElChildrenUpdated?: (
    fromEl: HTMLElement,
    toEl: HTMLElement
  ) => boolean;
  skipFromChildren?: (fromEl: HTMLElement) => boolean;
  addChild?: (parent: HTMLElement, child: HTMLElement) => void;
  childrenOnly?: boolean;
}

export class Morphel<T extends Element = Element> {
  /** The original element, which `restore()` puts back. */
  readonly element: T;

  readonly #original: Snapshot;
  #current: ChildNode;
  #isMorphing = false;

  constructor(element: T) {
    if (nodeTypeOf(element) !== ELEMENT) {
      throw new TypeError('Only an element can be morphed');
    }
    this.element = element;
    this.#current = element;
    this.#original = takeSnapshot(element);
  }

  /** The node now in place of the element: another one after a tag change. */
  get el(): ChildNode {
    // Something else, such as an outer Morphel, can put the element back.
    const isBack =
      read(this.#current, 'parentNode') === null &&
      read(this.element, 'parentNode') !== null;
    return isBack ? this.element : this.#current;
  }

  morph(toNode: string | Node, options?: MorphOptions): this {
    // The outer morph would lose track of the node the inner one puts in place.
    if (this.#isMorphing) {
      throw new TypeError("A morph's options can't morph the same Morphel");
    }
    const target = toTarget(toNode, this.el);
    if (target === undefined) {
      throw new TypeError('The target must be an element, text or a comment');
    }
    this.#isMorphing = true;
    try {
      // morphdom returns nothing when the target's isSameNode() skips the morph.
      const morphed = morphdom(this.el, target, options) as
        ChildNode | undefined;
      this.#current = morphed ?? this.el;
    } finally {
      this.#isMorphing = false;
    }
    return this;
  }

  restore(): this {
    restoreNodes(this.#original);
    if (this.el !== this.element) call(this.el, 'replaceWith', this.element);
    this.#current = this.element;
    restoreFields(this.#original);
    return this;
  }
}

/** What to give morphdom, or nothing if `toNode` holds nothing to morph to. */
function toTarget(
  toNode: string | Node,
  fromNode: Node
): string | Node | undefined {
  if (typeof toNode === 'string') {
    // For these two, morphdom reads the string as a page, which can be empty.
    if (['HTML', 'BODY'].includes(fromNode.nodeName)) return toNode;
    const template = document.createElement('template');
    template.innerHTML = toNode.trim();
    return firstNode(template.content);
  }
  const type = nodeTypeOf(toNode);
  if (type === FRAGMENT) return firstNode(toNode as DocumentFragment);
  // morphdom would move text or a comment into the page. It can be inside the
  // element, which then couldn't take its place back.
  if (type === TEXT || type === COMMENT) return toNode.cloneNode();
  return type === ELEMENT ? toNode : undefined;
}

/** The first element, or else the first node that isn't blank text. */
function firstNode(fragment: DocumentFragment): Node | undefined {
  return (
    fragment.firstElementChild ??
    Array.from(fragment.childNodes).find(
      ({ nodeType, nodeValue }) => nodeType !== TEXT || nodeValue?.trim() !== ''
    )
  );
}
