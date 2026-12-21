import morphdom from 'morphdom';
import { call, read } from './dom.ts';
import {
  restoreFields,
  restoreNodes,
  takeSnapshot,
  type Snapshot,
} from './snapshot.ts';

const TEXT = 3;
const COMMENT = 8;
const DOCUMENT = 9;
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

  constructor(element: T) {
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
    if (!isTarget(toNode, this.el)) {
      throw new TypeError('The target must be an element, text or a comment');
    }
    // morphdom returns nothing when the target's isSameNode() skips the morph.
    const morphed = morphdom(this.el, toTarget(toNode), options) as
      ChildNode | undefined;
    this.#current = morphed ?? this.el;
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

/** Whether `toNode` holds a node that `fromNode` can turn into. */
function isTarget(toNode: string | Node, fromNode: Node): boolean {
  if (typeof toNode === 'string') {
    // For these two, morphdom reads the string as a page, which can be empty.
    return toNode.trim() !== '' || ['HTML', 'BODY'].includes(fromNode.nodeName);
  }
  if (toNode.nodeType === FRAGMENT) {
    return (toNode as DocumentFragment).firstElementChild !== null;
  }
  return toNode.nodeType !== DOCUMENT;
}

/**
 * A copy of text or a comment, which morphdom would move into the page: it can
 * be inside the element, which then couldn't take its place back.
 */
function toTarget(toNode: string | Node): string | Node {
  if (typeof toNode === 'string') return toNode;
  const isCopied = [TEXT, COMMENT].includes(toNode.nodeType);
  return isCopied ? toNode.cloneNode() : toNode;
}
