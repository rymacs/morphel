import { Morphel, type MorphOptions } from './morphel.ts';

export { Morphel, type MorphOptions };

export default function morphel<T extends Element>(
  fromEl: T,
  toNode: string | Node,
  options?: MorphOptions
): Morphel<T> {
  return new Morphel(fromEl).morph(toNode, options);
}
