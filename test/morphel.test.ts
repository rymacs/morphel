import { Morphel } from '../src/index.ts';
import { mount } from './helpers.ts';

describe('Morphel', () => {
  it('keeps the element and its original html', () => {
    const element = mount('<p class="foo">bar</p>');
    const morphel = new Morphel(element);

    expect(morphel.element).toBe(element);
    expect(morphel.el).toBe(element);
    expect(morphel.originalHTML).toBe('<p class="foo">bar</p>');
  });

  it('morphs the element to new markup', () => {
    const element = mount('<p class="foo">bar</p>');

    new Morphel(element).morph('<p class="foo">baz</p>');

    expect(element.outerHTML).toBe('<p class="foo">baz</p>');
  });

  it('restores the original markup after several morphs', () => {
    const element = mount('<p class="foo">bar</p>');

    new Morphel(element)
      .morph('<p class="foo">baz</p>')
      .morph('<p class="foo">fuzz</p>')
      .restore();

    expect(element.outerHTML).toBe('<p class="foo">bar</p>');
  });

  it('restores nothing once the original html is cleared', () => {
    const element = mount('<p class="foo">bar</p>');
    const morphel = new Morphel(element).morph('<p class="foo">baz</p>');

    morphel.originalHTML = '';
    morphel.restore();

    expect(element.outerHTML).toBe('<p class="foo">baz</p>');
  });

  it('restores <body> in place', () => {
    const { body } = document;
    body.innerHTML = '<p>bar</p>';
    const morphel = new Morphel(body);

    body.innerHTML = '<p>baz</p>';
    morphel.restore();

    expect(document.body).toBe(body);
    expect(body.outerHTML).toBe('<body><p>bar</p></body>');
  });
});
