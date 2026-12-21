import morphel from '../src/index.ts';
import { mount } from './helpers.ts';

describe('morphel()', () => {
  it('morphs the element to new markup', () => {
    const element = mount('<p class="foo">bar</p>');

    morphel(element, '<p class="foo">baz</p>');

    expect(element.outerHTML).toBe('<p class="foo">baz</p>');
  });

  it('returns a Morphel that restores the element', () => {
    const element = mount('<p class="foo">bar</p>');

    morphel(element, '<p class="qux">baz</p>').restore();

    expect(element.outerHTML).toBe('<p class="foo">bar</p>');
  });
});
