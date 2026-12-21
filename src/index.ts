import { Morphel, type MorphOptions } from './morphel.ts';

export { Morphel, type MorphOptions };

/**
 * Morphs `fromEl` to match `toNode` and returns a Morphel whose `restore()`
 * undoes it. Takes the same arguments, and throws the same, as `morph()`.
 */
export default function morphel<T extends Element>(
  fromEl: T,
  toNode: string | Node,
  options?: MorphOptions
): Morphel<T> {
  return new Morphel(fromEl).morph(toNode, options);
}
