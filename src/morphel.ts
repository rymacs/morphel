import morphdom from 'morphdom';

export interface MorphOptions {
  childrenOnly?: boolean;
  getNodeKey?: (node: Node) => unknown;
  onBeforeElChildrenUpdated?: (
    fromEl: HTMLElement,
    toEl: HTMLElement
  ) => boolean;
  onBeforeElUpdated?: (fromEl: HTMLElement, toEl: HTMLElement) => boolean;
  onBeforeNodeAdded?: (node: Node) => Node;
  onBeforeNodeDiscarded?: (node: Node) => boolean;
  onElUpdated?: (el: HTMLElement) => void;
  onNodeAdded?: (node: Node) => Node;
  onNodeDiscarded?: (node: Node) => void;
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
