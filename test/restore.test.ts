import { Morphel } from '../src/index.ts';
import { mount } from './helpers.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** The first match for `selector` in `element`, which must have one. */
function find(element: Element, selector: string): HTMLElement {
  const match = element.querySelector<HTMLElement>(selector);
  if (!match) throw new Error(`No ${selector}`);
  return match;
}

describe('restore()', () => {
  it.each([
    ['text', '<p>a</p>', '<p>b</p>'],
    ['a comment', '<p><!--a--></p>', '<p><!--b--></p>'],
    ['nested children', '<p><i><b>1</b></i>t</p>', '<p><u>2</u></p>'],
    ['an added child', '<p><i>1</i></p>', '<p><b>0</b><i>1</i><b>2</b></p>'],
    ['an emptied element', '<p>a<b>1</b></p>', '<p></p>'],
    ['a filled element', '<p></p>', '<p>a<b>1</b></p>'],
    ['a changed attribute', '<p class="a"></p>', '<p class="b"></p>'],
    ['a removed attribute', '<p class="a"></p>', '<p></p>'],
    ['an added attribute', '<p></p>', '<p class="a" hidden></p>'],
    [
      'moved ids',
      '<p><i id="a"></i><b id="b"></b></p>',
      '<p><b id="b"></b><i id="a"></i></p>',
    ],
    [
      'swapped nesting',
      '<p><i id="a"><b id="b"></b></i></p>',
      '<p><b id="b"><i id="a"></i></b></p>',
    ],
  ])('puts back %s', (_, original, target) => {
    const element = mount(original);

    new Morphel(element).morph(target).restore();

    expect(element.outerHTML).toBe(original);
  });

  it('puts back the same nodes, with their listeners', () => {
    const element = mount('<div><button>Buy</button></div>');
    const button = find(element, 'button');
    const onClick = vi.fn();
    button.addEventListener('click', onClick);

    new Morphel(element).morph('<div><p>Sold out</p></div>').restore();
    find(element, 'button').click();

    expect(element.firstChild).toBe(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('leaves nodes that never changed where they are', () => {
    const element = mount('<div><i>1</i><b>2</b></div>');
    const morphel = new Morphel(element).morph(
      '<div><i>1</i><b>2</b><u>3</u></div>'
    );
    const observer = new MutationObserver(() => undefined);
    observer.observe(element, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    });

    morphel.restore();
    const records = observer.takeRecords();

    expect(records.map((record) => record.type)).toEqual(['childList']);
    expect(records[0].removedNodes).toHaveLength(1);
    expect(records[0].addedNodes).toHaveLength(0);
  });

  it('leaves an element whose attributes never changed alone', () => {
    const element = mount('<div class="a" title="b"><i id="c">1</i></div>');
    document.body.append(element);
    const morphel = new Morphel(element);
    const observer = new MutationObserver(() => undefined);
    observer.observe(document, {
      attributes: true,
      childList: true,
      subtree: true,
    });

    morphel.restore();

    expect(observer.takeRecords()).toEqual([]);
  });

  it('drops an added attribute that shares its name with an original', () => {
    const svg = mount('<svg><a href="#a"></a></svg>');
    const link = find(svg, 'a');
    const morphel = new Morphel(link);

    link.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#b');
    morphel.restore();

    expect(link.outerHTML).toBe('<a href="#a"></a>');
  });

  it('puts back the original attributes every time', () => {
    const element = mount('<p class="a"></p>');
    const morphel = new Morphel(element);

    morphel.morph('<p></p>').restore();
    morphel.morph('<p class="b"></p>').restore();

    expect(element.className).toBe('a');
  });

  it('reads the attributes a fixed number of times, however many there are', () => {
    const names = Array.from({ length: 50 }, (_, index) => `data-a${index}`);
    const element = mount(`<p ${names.join(' ')}></p>`);
    const morphel = new Morphel(element);
    const attributes = vi.spyOn(Element.prototype, 'attributes', 'get');

    morphel.restore();
    const reads = attributes.mock.calls.length;
    attributes.mockRestore();

    expect(reads).toBeLessThan(10);
  });

  it('tells apart attributes that share a name', () => {
    const XLINK = 'http://www.w3.org/1999/xlink';
    const svg = mount('<svg><a href="#a" xlink:href="#b"></a></svg>');
    const link = find(svg, 'a');
    const morphel = new Morphel(link);

    link.removeAttribute('href');
    link.setAttributeNS(XLINK, 'xlink:href', '#c');
    morphel.restore();

    expect(link.getAttribute('href')).toBe('#a');
    expect(link.getAttributeNS(XLINK, 'href')).toBe('#b');
  });

  it('undoes changes made without morph()', () => {
    const element = mount('<p class="a">bar</p>');
    const morphel = new Morphel(element);

    element.className = 'b';
    element.innerHTML = '<i>baz</i>';
    morphel.restore();

    expect(element.outerHTML).toBe('<p class="a">bar</p>');
  });

  it('restores removed nodes before they go back in the page', () => {
    const seen: string[] = [];
    customElements.define(
      'x-probe',
      class extends HTMLElement {
        connectedCallback() {
          seen.push(this.outerHTML);
        }
      }
    );
    const original = '<x-probe class="a"><b>1</b></x-probe>';
    const element = mount(`<div>${original}</div>`);
    document.body.append(element);
    const probe = find(element, 'x-probe');

    const inside = new Morphel(element);
    inside.morph('<div><x-probe class="b">2</x-probe></div>');
    inside.morph('<div></div>');
    seen.length = 0;
    inside.restore();
    expect(seen).toEqual([original]);

    new Morphel(probe).morph('<p>2</p>').restore();
    expect(seen).toEqual([original, original]);
  });

  it('restores an element that was moved inside its own child', () => {
    const element = mount('<p><b>1</b></p>');
    const child = find(element, 'b');
    const morphel = new Morphel(element);

    element.replaceWith(child);
    child.append(element);
    morphel.restore();

    expect(element.outerHTML).toBe('<p><b>1</b></p>');
  });

  it('can morph and restore again', () => {
    const element = mount('<p>bar</p>');
    const morphel = new Morphel(element);

    morphel.morph('<p><b>1</b></p>').restore();
    morphel.morph('<ul><li>2</li></ul>').restore();

    expect(element.outerHTML).toBe('<p>bar</p>');
  });

  it('keeps SVG children in the SVG namespace', () => {
    const svg = mount('<svg><g><circle r="5"></circle></g></svg>');
    const group = find(svg, 'g');

    new Morphel(group).morph('<g></g>').restore();

    expect(group.firstElementChild?.namespaceURI).toBe(SVG);
  });

  it('puts back namespaced attributes', () => {
    const svg = mount('<svg><use xlink:href="#a"></use></svg>');
    const use = find(svg, 'use');
    const morphel = new Morphel(use);

    use.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
    morphel.restore();

    expect(use.getAttributeNS('http://www.w3.org/1999/xlink', 'href')).toBe(
      '#a'
    );
  });

  it('puts back attributes that setAttribute() rejects', () => {
    const element = mount('<p =a="buy"></p>');

    new Morphel(element).morph('<p></p>').restore();

    expect(element.outerHTML).toBe('<p =a="buy"></p>');
  });
});

/** Gives a form its field as a property, which browsers do and jsdom doesn't. */
function shadow(form: Element, name: string): void {
  Object.defineProperty(form, name, { value: form.firstElementChild });
}

describe('restore() with names that clash with DOM members', () => {
  it.each([
    'attributes',
    'childNodes',
    'firstChild',
    'insertBefore',
    'nodeType',
    'nodeValue',
    'localName',
    'getAttributeNS',
    'setAttributeNodeNS',
    'removeAttributeNS',
  ])('restores a form with a field named %s', (name) => {
    const original = `<form class="a" id="f"><input name="${name}"><b>1</b></form>`;
    const form = mount(original);
    shadow(form, name);
    const morphel = new Morphel(form);

    Element.prototype.replaceChildren.call(form, 'gone');
    Element.prototype.setAttribute.call(form, 'class', 'b');
    Element.prototype.setAttribute.call(form, 'title', 'b');
    morphel.restore();

    const { get } = Object.getOwnPropertyDescriptor(
      Element.prototype,
      'outerHTML'
    ) as { get: () => string };
    expect(get.call(form)).toBe(original);
  });

  it.each(['remove', 'nextSibling', 'replaceWith', 'parentNode'])(
    'drops an added form with a field named %s',
    (name) => {
      const element = mount('<div>Cart</div>');
      const page = element.parentElement as Element;
      const form = `<form><button name="${name}">1</button></form>`;

      const inside = new Morphel(element).morph(`<div>${form}</div>`);
      shadow(find(page, 'form'), name);
      inside.restore();
      expect(page.innerHTML).toBe('<div>Cart</div>');

      const instead = new Morphel(element).morph(form);
      shadow(find(page, 'form'), name);
      instead.restore();
      expect(page.innerHTML).toBe('<div>Cart</div>');
    }
  );

  it('restores an element named after an Object member', () => {
    const element = mount('<div><constructor>1</constructor></div>');

    new Morphel(element).morph('<div></div>').restore();

    expect(element.innerHTML).toBe('<constructor>1</constructor>');
  });
});

describe('restore() on an element that loads something', () => {
  /** The attributes `restore()` changes, in order. */
  function restoredAttributes(original: string, target: string) {
    const frame = mount(original);
    const morphel = new Morphel(frame).morph(target);
    const observer = new MutationObserver(() => undefined);
    observer.observe(frame, { attributes: true });
    morphel.restore();
    return observer.takeRecords().map((record) => record.attributeName);
  }

  it.each([
    ['iframe', 'src'],
    ['iframe', 'srcdoc'],
    ['img', 'srcset'],
    ['link', 'href'],
    ['object', 'data'],
  ])('puts back the other attributes of an %s before its %s', (tag, name) => {
    expect(
      restoredAttributes(`<${tag} ${name}="a" class="b"></${tag}>`, `<${tag}>`)
    ).toEqual(['class', name]);
  });

  it('puts a srcdoc back before the src it hides', () => {
    expect(
      restoredAttributes(
        '<iframe src="about:blank#a" srcdoc="a"></iframe>',
        '<iframe src="about:blank#b"></iframe>'
      )
    ).toEqual(['srcdoc', 'src']);
  });

  it.each(['sandbox', 'allow', 'allowfullscreen', 'csp', 'credentialless'])(
    'loads a frame again when its %s changed, though its src did not',
    (name) => {
      const src = 'src="about:blank#a"';
      expect(
        restoredAttributes(
          `<iframe ${src} ${name}="a"></iframe>`,
          `<iframe ${src}></iframe>`
        )
      ).toEqual([name, 'src']);
    }
  );

  it("doesn't load a frame again when only other attributes changed", () => {
    const frame = '<iframe sandbox="a" src="about:blank#a"';

    expect(
      restoredAttributes(
        `${frame} class="a"></iframe>`,
        `${frame} class="b"></iframe>`
      )
    ).toEqual(['class']);
  });

  it('leaves the content of a meta alone when only its name changed', () => {
    expect(
      restoredAttributes(
        '<meta name="a" content="c">',
        '<meta name="b" content="c">'
      )
    ).toEqual(['name']);
  });

  it('never pairs a refresh with the content of another meta', () => {
    const text = '<meta name="description" content="0;url=/a">';
    const refresh = '<meta http-equiv="refresh" content="600">';

    expect(restoredAttributes(text, refresh)).toEqual([
      'content',
      'name',
      'http-equiv',
      'content',
    ]);
    expect(restoredAttributes(refresh, text)).toEqual([
      'content',
      'http-equiv',
      'name',
      'content',
    ]);
  });

  it('puts the sandbox back before dropping a srcdoc that hides the src', () => {
    expect(
      restoredAttributes(
        '<iframe src="about:blank#a" sandbox></iframe>',
        '<iframe src="about:blank#b" srcdoc="b"></iframe>'
      )
    ).toEqual(['sandbox', 'src', 'srcdoc']);
  });
});

describe('restore() on form fields', () => {
  it('puts back typed text and ticked boxes', () => {
    const form = mount('<form><input value="a"><input type="checkbox"></form>');
    const [text, box] = form.querySelectorAll('input');
    text.value = 'typed';
    box.checked = true;

    new Morphel(form)
      .morph('<form><input value="b"><input type="checkbox"></form>')
      .restore();

    expect(text.value).toBe('typed');
    expect(text.getAttribute('value')).toBe('a');
    expect(box.checked).toBe(true);
  });

  it('puts back the choice in a radio group that a morph renamed', () => {
    const form = mount(
      '<form><input type="radio" name="s" checked><input type="radio" name="s"></form>'
    );
    const [first, second] = form.querySelectorAll('input');
    const morphel = new Morphel(form).morph(
      '<form><input type="radio" name="x"><input type="radio" name="y"></form>'
    );

    second.checked = true;
    morphel.restore();

    expect([first.checked, second.checked]).toEqual([true, false]);
  });

  it('puts back the text of a textarea', () => {
    const area = mount('<textarea>a</textarea>') as HTMLTextAreaElement;
    area.value = 'typed';

    new Morphel(area).morph('<textarea>b</textarea>').restore();

    expect(area.value).toBe('typed');
    expect(area.defaultValue).toBe('a');
  });

  it('puts back the choice in a select, or that there was none', () => {
    const select = mount(
      '<select><option>1</option><option>2</option></select>'
    ) as HTMLSelectElement;
    const target = '<select><option selected>3</option></select>';

    select.selectedIndex = 1;
    new Morphel(select).morph(target).restore();
    expect(select.value).toBe('2');

    select.selectedIndex = -1;
    new Morphel(select).morph(target).restore();
    expect(select.selectedIndex).toBe(-1);
  });

  it('puts back every choice in a multiple select', () => {
    const select = mount(
      '<select multiple><option>1</option><option>2</option><option>3</option></select>'
    ) as HTMLSelectElement;
    select.options[0].selected = true;
    select.options[2].selected = true;

    new Morphel(select).morph('<select><option>4</option></select>').restore();

    expect([...select.selectedOptions].map((option) => option.value)).toEqual([
      '1',
      '3',
    ]);
  });

  it('leaves the files of a file input alone', () => {
    const input = mount('<input type="file">') as HTMLInputElement;
    const setValue = vi.spyOn(input, 'value', 'set');
    vi.spyOn(input, 'value', 'get').mockReturnValueOnce('C:\\fakepath\\a.png');

    new Morphel(input).restore();

    expect(setValue).not.toHaveBeenCalled();
  });

  it('puts back a button without the text typed while it was a field', () => {
    const form = mount('<form><input type="submit"></form>');
    const morphel = new Morphel(form).morph('<form><input type="text"></form>');

    (find(form, 'input') as HTMLInputElement).value = 'typed';
    morphel.restore();

    expect(form.innerHTML).toBe('<input type="submit">');
  });

  it('puts back other fields next to a file input', () => {
    const form = mount('<form><input type="file"><input value="a"></form>');
    const text = form.lastElementChild as HTMLInputElement;
    text.value = 'typed';

    const morphel = new Morphel(form);
    text.value = 'b';
    morphel.restore();

    expect(text.value).toBe('typed');
  });

  it('puts back everything but the files of a file input', () => {
    const input = mount('<input type="file">') as HTMLInputElement;
    input.checked = true;

    const morphel = new Morphel(input);
    input.checked = false;
    morphel.restore();

    expect(input.checked).toBe(true);
  });
});
