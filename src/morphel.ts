import morphdom from 'morphdom';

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

  originalHTML?: string;

  #current: ChildNode;

  constructor(element: T) {
    this.element = element;
    this.#current = element;
    this.originalHTML = element.outerHTML;
  }

  /** The node now in place of the element: another one after a tag change. */
  get el(): ChildNode {
    return this.#current;
  }

  morph(toNode: string | Node, options?: MorphOptions): this {
    // morphdom returns nothing when the target's isSameNode() skips the morph.
    const morphed = morphdom(this.#current, toNode, options) as
      ChildNode | undefined;
    this.#current = morphed ?? this.#current;
    return this;
  }

  restore(): this {
    if (this.#current !== this.element) {
      this.#current.replaceWith(this.element);
      this.#current = this.element;
    }
    if (this.originalHTML !== undefined && this.originalHTML !== '') {
      morphdom(this.element, this.originalHTML);
    }
    return this;
  }
}
