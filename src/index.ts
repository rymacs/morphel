import { Morphel, type MorphOptions } from './morphel.ts';

export { Morphel };

export default function morphel(
  fromEl: Element,
  toNode: string | Node,
  options?: MorphOptions
) {
  return new Morphel(fromEl).morph(toNode, options);
}
