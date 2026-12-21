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
  onBeforeElUpdated?: (fromEl: Element, toEl: Element) => boolean;
  onElUpdated?: (el: Element) => void;
  onBeforeNodeDiscarded?: (node: Node) => boolean;
  onNodeDiscarded?: (node: Node) => void;
  onBeforeElChildrenUpdated?: (fromEl: Element, toEl: Element) => boolean;
  skipFromChildren?: (fromEl: Element) => boolean;
  addChild?: (parent: Element, child: Node) => void;
  childrenOnly?: boolean;
}

/** Remembers an element as it is now, so `restore()` can undo later changes. */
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

  /**
   * Morphs the node at `el` to match `toNode`, which is HTML or a node. The HTML
   * isn't sanitized, and a node can lose its children to the element. `options`
   * apply to this morph only. Throws a TypeError when there is nothing to morph
   * to, such as an empty string for anything but `<html>` or `<body>`.
   */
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

  /**
   * Puts back the original nodes, attributes and form fields as they were when
   * this Morphel was created. Undoes changes made without `morph()` too.
   */
  restore(): this {
    // Before it goes back in the page, so custom elements connect restored.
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
