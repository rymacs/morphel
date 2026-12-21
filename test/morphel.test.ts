import { Morphel } from '../src/index.ts';
import { mount } from './helpers.ts';

describe('Morphel', () => {
  it('keeps the element', () => {
    const element = mount('<p class="foo">bar</p>');
    const morphel = new Morphel(element);

    expect(morphel.element).toBe(element);
    expect(morphel.el).toBe(element);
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

  it('restores <body> in place', () => {
    const { body } = document;
    body.innerHTML = '<p>bar</p>';
    const morphel = new Morphel(body);

    body.innerHTML = '<p>baz</p>';
    morphel.restore();

    expect(document.body).toBe(body);
    expect(body.outerHTML).toBe('<body><p>bar</p></body>');
  });

  describe('when the target has another tag', () => {
    it('restores the original element in the page', () => {
      const element = mount('<p>bar</p>');
      const parent = element.parentElement;
      const morphel = new Morphel(element).morph('<span>baz</span>');

      expect(parent?.innerHTML).toBe('<span>baz</span>');
      expect(morphel.el).toBe(parent?.firstChild);

      morphel.restore();

      expect(parent?.innerHTML).toBe('<p>bar</p>');
      expect(parent?.firstChild).toBe(element);
      expect(morphel.el).toBe(element);
    });

    it('morphs the replacement when morphed again', () => {
      const element = mount('<p>bar</p>');
      const parent = element.parentElement;
      const morphel = new Morphel(element);

      morphel.morph('<span>baz</span>').morph('<b>fuzz</b>');
      expect(parent?.innerHTML).toBe('<b>fuzz</b>');

      morphel.restore();
      expect(parent?.innerHTML).toBe('<p>bar</p>');
    });

    it('restores an element that was morphed into text', () => {
      const element = mount('<p>bar</p>');
      const parent = element.parentElement;

      const morphel = new Morphel(element).morph('baz');
      expect(parent?.innerHTML).toBe('baz');

      morphel.restore();
      expect(parent?.innerHTML).toBe('<p>bar</p>');
    });

    it('restores an element outside the page', () => {
      const element = document.createElement('p');
      element.textContent = 'bar';

      const morphel = new Morphel(element).morph('<span>baz</span>').restore();

      expect(morphel.el).toBe(element);
      expect(element.outerHTML).toBe('<p>bar</p>');
    });
  });

  it('follows the element when something else puts it back', () => {
    const element = mount('<p>1</p>');
    const parent = element.parentElement as Element;
    const outer = new Morphel(parent);
    const inner = new Morphel(element).morph('<span>2</span>');

    outer.restore();
    expect(inner.el).toBe(element);

    inner.morph('<p>3</p>');
    expect(parent.innerHTML).toBe('<p>3</p>');

    inner.restore();
    expect(parent.innerHTML).toBe('<p>1</p>');
  });

  it.each([
    ['an empty string', () => ''],
    ['a blank string', () => ' \n '],
    ['an empty fragment', () => document.createDocumentFragment()],
    [
      'a blank fragment',
      () => document.createRange().createContextualFragment(' \n '),
    ],
    ['a document', () => new Document()],
    [
      'a doctype',
      () => document.implementation.createDocumentType('a', '', ''),
    ],
    ['an attribute', () => document.createAttribute('a')],
    ['null', () => null as unknown as Node],
    ['undefined', () => undefined as unknown as Node],
    ['a number', () => 1 as unknown as Node],
    ['an object', () => ({ nodeType: 1 }) as unknown as Node],
    ['an array of nodes', () => [document.body] as unknown as Node],
  ])('rejects %s and leaves the element alone', (_, target) => {
    const element = mount('<p>1</p>');
    const morphel = new Morphel(element);

    expect(() => morphel.morph(target())).toThrow(
      new TypeError('The target must be an element, text or a comment')
    );
    expect(morphel.restore().el).toBe(element);
    expect(element.outerHTML).toBe('<p>1</p>');
  });

  it.each([
    ['text', '<div>bar<b>1</b></div>', 'bar'],
    ['comment', '<div><!--bar--><b>1</b></div>', '<!--bar-->'],
  ])('restores an element morphed into its own %s', (_, html, morphed) => {
    const element = mount(html);
    const parent = element.parentElement;

    const morphel = new Morphel(element).morph(element.firstChild as Node);
    expect(parent?.innerHTML).toBe(morphed);

    morphel.restore();
    expect(parent?.innerHTML).toBe(html);
    expect(parent?.firstChild).toBe(element);
  });

  it('ignores the space around a string of text', () => {
    const element = mount('<p>1</p>');
    const parent = element.parentElement;

    new Morphel(element).morph('\n  2\n');

    expect(parent?.innerHTML).toBe('2');
  });

  it('leaves text used as the target where it is', () => {
    const element = mount('<p>1</p>bar');
    const parent = element.parentElement;

    const morphel = new Morphel(element).morph(element.nextSibling as Node);
    expect(parent?.innerHTML).toBe('barbar');

    morphel.restore();
    expect(parent?.innerHTML).toBe('<p>1</p>bar');
  });

  describe.each([
    ['a string', (html: string) => html],
    [
      'a fragment',
      (html: string) => {
        const template = document.createElement('template');
        template.innerHTML = html;
        return template.content;
      },
    ],
  ])('with %s as the target', (_, target) => {
    it.each([
      ['the element', '<b>2</b>', '<b>2</b>'],
      ['the first of several elements', '<b>2</b><i>3</i>', '<b>2</b>'],
      ['an element after a comment', '<!-- 2 --><b>3</b>', '<b>3</b>'],
      ['an element after text', '2 <b>3</b>', '<b>3</b>'],
      ['the text when there is no element', '2', '2'],
      ['the comment when there is no element', '<!--2-->', '<!--2-->'],
      ['the first node that is not blank', ' <!--2-->3', '<!--2-->'],
      ['a blank comment', '<!-- -->', '<!-- -->'],
      ['a table row', '<tr><td>2</td></tr>', '<tr><td>2</td></tr>'],
    ])('takes %s', (_name, html, expected) => {
      const element = mount('<p>1</p>');
      const parent = element.parentElement;

      const morphel = new Morphel(element).morph(target(html));
      expect(parent?.innerHTML).toBe(expected);

      morphel.restore();
      expect(parent?.innerHTML).toBe('<p>1</p>');
    });
  });

  it.each([
    ['null', () => null],
    ['a selector', () => '#cart'],
    ['text', () => document.createTextNode('1')],
    ['a document', () => document],
    ['a fragment', () => document.createDocumentFragment()],
  ])("can't remember %s", (_, value) => {
    expect(() => new Morphel(value() as unknown as Element)).toThrow(
      new TypeError('Only an element can be morphed')
    );
  });

  it('morphs to a form with a field named nodeType', () => {
    const target = mount('<form><input name="nodeType"></form>');
    Object.defineProperty(target, 'nodeType', { value: target.firstChild });

    const morphel = new Morphel(mount('<p>1</p>')).morph(target);

    expect(morphel.el).toBe(target);
  });

  it.each(['<body>', '<html>'])('empties %s with an empty string', (tag) => {
    const element = tag === '<body>' ? document.body : document.documentElement;
    document.body.innerHTML = '<p>1</p>';
    const morphel = new Morphel(element).morph('');
    expect(document.querySelector('p')).toBeNull();

    morphel.restore();
    expect(document.body.innerHTML).toBe('<p>1</p>');
  });

  it('keeps el on the replacement when both are out of the page', () => {
    const element = document.createElement('p');
    const morphel = new Morphel(element).morph('<b>1</b>');

    expect(morphel.el.nodeName).toBe('B');
  });

  it('keeps el on the replacement when the element is used elsewhere', () => {
    const element = mount('<p>1</p>');
    const morphel = new Morphel(element).morph('<b>1</b>');

    document.createElement('div').append(element);

    expect(morphel.el.nodeName).toBe('B');
  });

  it('refuses to morph again from its own options', () => {
    const element = mount('<p>1</p>');
    const parent = element.parentElement;
    const morphel = new Morphel(element);
    function onElUpdated(): void {
      morphel.morph('<b>3</b>');
    }

    expect(() => morphel.morph('<p>2</p>', { onElUpdated })).toThrow(
      new TypeError("A morph's options can't morph the same Morphel")
    );

    morphel.restore();
    expect(parent?.innerHTML).toBe('<p>1</p>');
    expect(parent?.firstChild).toBe(element);

    morphel.morph('<b>3</b>');
    expect(parent?.innerHTML).toBe('<b>3</b>');
  });

  it('stays on the element when morphed into itself', () => {
    const element = mount('<p>bar</p>');

    expect(new Morphel(element).morph(element).el).toBe(element);
  });

  it('stays on the element when isSameNode() skips the morph', () => {
    const element = mount('<p>bar</p>');
    const target = mount('<p>baz</p>');
    target.isSameNode = (other) => other === element;

    const morphel = new Morphel(element).morph(target);

    expect(morphel.el).toBe(element);
    expect(element.textContent).toBe('bar');
  });
});
