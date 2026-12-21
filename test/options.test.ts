import { Morphel, type MorphOptions } from '../src/index.ts';
import { mount } from './helpers.ts';

/** The element after a morph with `options`, checking that it can be undone. */
function morphWith(
  options: MorphOptions,
  html: string,
  target: string
): string {
  const element = mount(html);
  const morphel = new Morphel(element).morph(target, options);
  const morphed = element.outerHTML;

  morphel.restore();
  expect(element.outerHTML).toBe(html);
  return morphed;
}

describe('the options of morph()', () => {
  it('getNodeKey says which nodes to keep', () => {
    const element = mount('<ul><li title="a">1</li><li title="b">2</li></ul>');
    const last = element.lastChild;

    new Morphel(element).morph('<ul><li title="b">3</li></ul>', {
      getNodeKey: (node) =>
        node instanceof Element ? node.getAttribute('title') : null,
    });

    expect(element.outerHTML).toBe('<ul><li title="b">3</li></ul>');
    expect(element.firstChild).toBe(last);
  });

  it('onBeforeNodeAdded can leave a node out', () => {
    expect(
      morphWith(
        { onBeforeNodeAdded: (node) => node.nodeName !== 'B' && node },
        '<p></p>',
        '<p><b>1</b><i>2</i></p>'
      )
    ).toBe('<p><i>2</i></p>');
  });

  it('onBeforeElUpdated can leave an element alone', () => {
    expect(
      morphWith(
        { onBeforeElUpdated: (fromEl) => fromEl.nodeName !== 'B' },
        '<p><b>1</b><i>1</i></p>',
        '<p><b>2</b><i>2</i></p>'
      )
    ).toBe('<p><b>1</b><i>2</i></p>');
  });

  it('onBeforeElChildrenUpdated can leave the children alone', () => {
    expect(
      morphWith(
        { onBeforeElChildrenUpdated: () => false },
        '<p class="a">1</p>',
        '<p class="b">2</p>'
      )
    ).toBe('<p class="b">1</p>');
  });

  it('onBeforeNodeDiscarded can keep a node', () => {
    expect(
      morphWith(
        { onBeforeNodeDiscarded: (node) => node.nodeName !== 'B' },
        '<p><b>1</b><i>1</i></p>',
        '<p></p>'
      )
    ).toBe('<p><b>1</b></p>');
  });

  it('skipFromChildren can keep the children and add the new ones', () => {
    expect(
      morphWith(
        { skipFromChildren: () => true },
        '<p><b>1</b></p>',
        '<p><i>2</i></p>'
      )
    ).toBe('<p><b>1</b><i>2</i></p>');
  });

  it('addChild decides where a new node goes, text and comments included', () => {
    expect(
      morphWith(
        {
          addChild: (parent, child) => {
            parent.prepend(child);
          },
        },
        '<p></p>',
        '<p>1<!--2--><b>3</b></p>'
      )
    ).toBe('<p><b>3</b><!--2-->1</p>');
  });

  it('childrenOnly leaves the attributes of the element alone', () => {
    expect(
      morphWith(
        { childrenOnly: true },
        '<p class="a">1</p>',
        '<p class="b">2</p>'
      )
    ).toBe('<p class="a">2</p>');
  });

  it('tells about every node added, updated and discarded, but not restored', () => {
    const calls: string[] = [];

    morphWith(
      {
        onNodeAdded: (node) => calls.push(`added ${node.nodeName}`),
        onElUpdated: (el) => calls.push(`updated ${el.nodeName}`),
        onNodeDiscarded: (node) => calls.push(`discarded ${node.nodeName}`),
      },
      '<p><b>1</b></p>',
      '<p><i>2</i></p>'
    );

    expect(calls.sort()).toEqual([
      'added #text',
      'added I',
      'discarded #text',
      'discarded B',
      'updated P',
    ]);
  });
});
