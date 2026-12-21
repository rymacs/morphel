import type morphdom from 'morphdom';
import morphel, { Morphel, type MorphOptions } from 'morphel';

declare const div: HTMLDivElement;

describe('morphel()', () => {
  it('returns a Morphel that keeps the type of the element', () => {
    expectTypeOf(morphel(div, '<p></p>')).toEqualTypeOf<
      Morphel<HTMLDivElement>
    >();
  });

  it('takes markup or a node, and optional options', () => {
    expectTypeOf(morphel).toBeCallableWith(div, '<p></p>');
    expectTypeOf(morphel).toBeCallableWith(div, div, { childrenOnly: true });
    // @ts-expect-error the target must be markup or a node.
    expectTypeOf(morphel).toBeCallableWith(div, 1);
    // @ts-expect-error only an element has markup to restore.
    expectTypeOf(morphel).toBeCallableWith(document, '<p></p>');
  });
});

describe('Morphel', () => {
  const instance = new Morphel(div);

  it('keeps the type of its element', () => {
    expectTypeOf(instance).toEqualTypeOf<Morphel<HTMLDivElement>>();
    expectTypeOf(instance.element).toEqualTypeOf<HTMLDivElement>();
  });

  it('has an el that a morph can turn into any child node', () => {
    expectTypeOf(instance.el).toEqualTypeOf<ChildNode>();
  });

  it('chains morph() and restore()', () => {
    expectTypeOf(instance.morph('<p></p>')).toEqualTypeOf(instance);
    expectTypeOf(instance.restore()).toEqualTypeOf(instance);
  });
});

describe('MorphOptions', () => {
  it('fits the options morphdom takes', () => {
    type MorphdomOptions = NonNullable<Parameters<typeof morphdom>[2]>;

    expectTypeOf<keyof MorphOptions>().toEqualTypeOf<keyof MorphdomOptions>();
    expectTypeOf<MorphOptions>().toExtend<MorphdomOptions>();
  });

  it('says which nodes its functions get', () => {
    type Parameter<K extends keyof MorphOptions> = Parameters<
      Extract<MorphOptions[K], (...args: never[]) => unknown>
    >;

    expectTypeOf<Parameter<'addChild'>>().toEqualTypeOf<
      [parent: Element, child: Node]
    >();
    expectTypeOf<Parameter<'onBeforeElUpdated'>>().toEqualTypeOf<
      [fromEl: Element, toEl: Element]
    >();
    expectTypeOf<Parameter<'onBeforeElChildrenUpdated'>>().toEqualTypeOf<
      [fromEl: Element, toEl: Element]
    >();
    expectTypeOf<Parameter<'onElUpdated'>>().toEqualTypeOf<[el: Element]>();
    expectTypeOf<Parameter<'skipFromChildren'>>().toEqualTypeOf<
      [fromEl: Element]
    >();
  });
});
