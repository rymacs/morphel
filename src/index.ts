import { Morphel, type MorphOptions } from './morphel.ts';

export { Morphel, type MorphOptions };

export default function morphel(
  fromEl: Element,
  toNode: string | Node,
  options?: MorphOptions
) {
  return new Morphel(fromEl).morph(toNode, options);
}
