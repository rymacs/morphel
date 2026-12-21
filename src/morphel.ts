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
  readonly element: T;

  originalHTML?: string;

  get el() {
    return this.element;
  }

  constructor(element: T) {
    this.element = element;
    this.originalHTML = element.outerHTML;
  }

  morph(toNode: string | Node, options?: MorphOptions) {
    morphdom(this.element, toNode, options);
    return this;
  }

  restore() {
    if (this.originalHTML !== undefined && this.originalHTML !== '') {
      morphdom(this.element, this.originalHTML);
    }

    return this;
  }
}
