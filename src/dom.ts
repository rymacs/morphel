type Method = (...args: never[]) => unknown;

/**
 * Reads a DOM property past anything of the same name on the node itself: a
 * form has a property for each of its fields, so in a form with a field named
 * "attributes", `form.attributes` is that field.
 */
export function read<N extends Node, K extends keyof N>(
  node: N,
  name: K
): N[K] {
  return Reflect.get(Object.getPrototypeOf(node) as N, name, node);
}

/** Calls a DOM method past anything of the same name on the node itself. */
export function call<N extends Node, K extends keyof N>(
  node: N,
  name: K,
  ...args: N[K] extends (...args: infer A) => unknown ? A : never
): void {
  Reflect.apply(read(node, name) as Method, node, args);
}

/** The `nodeType` of a DOM node, or nothing for any other value. */
export function nodeTypeOf(value: unknown): number | undefined {
  const isObject = typeof value === 'object' && value !== null;
  return isObject ? read(value as Node, 'nodeType') : undefined;
}
