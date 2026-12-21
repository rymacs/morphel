# morphel

[![npm](https://img.shields.io/npm/v/morphel)](https://www.npmjs.com/package/morphel)
[![CI](https://img.shields.io/github/actions/workflow/status/rymacs/morphel/main.yml?branch=main&label=CI)](https://github.com/rymacs/morphel/actions/workflows/main.yml)
[![Node](https://img.shields.io/node/v/morphel)](https://nodejs.org/)
[![License](https://img.shields.io/npm/l/morphel)](./LICENSE)

Morph a DOM element with morphdom, then restore it to its original state.

[morphdom](https://github.com/patrick-steele-idem/morphdom) changes an element
to match some HTML or another element. morphel remembers the element first, so
you can undo every change with one call. It's about 1.4 kB minified and
brotlied, plus 1.7 kB for morphdom.

```js
import morphel from 'morphel';

const button = document.createElement('button');
button.textContent = 'Add to cart';

const morphed = morphel(button, '<button disabled>Adding…</button>');
button.outerHTML; // => '<button disabled="">Adding…</button>'

morphed.restore();
button.outerHTML; // => '<button>Add to cart</button>'
```

## Installation

```shell
npm install morphel
```

```shell
yarn add morphel
```

Works in any browser with ES2022. Ships ESM, CommonJS and TypeScript types, and
needs Node 22.13+ for tools and tests. With `require()`, the function is the
`default` export: `const { default: morphel, Morphel } = require('morphel')`.

You can import it on a server, but only morph where there is a `document`.
morphdom looks for one when it loads, so in tests without a browser, set the
`document` and `HTMLElement` globals before you import morphel.

## Morphing

`morphel(element, target, options)` remembers `element`, morphs it to match
`target` and returns a `Morphel`. The target is a string of HTML or a node. A
target node may lose its children to the element, so pass a copy if you need
it again. A target with nothing in it, such as an empty string, or that isn't a
node throws a `TypeError`.

A string or a fragment can hold several nodes. morphel uses the first element
and ignores the rest, or the first text or comment if there is no element.

Use the `Morphel` class to remember an element now and morph it later, as many
times as you like. `restore()` always goes back to how the element was when the
`Morphel` was created.

```js
import { Morphel } from 'morphel';

const status = document.createElement('p');
status.textContent = 'Ready';

const morphed = new Morphel(status);
morphed.morph('<p class="busy">Saving</p>').morph('<p class="done">Saved</p>');
status.outerHTML; // => '<p class="done">Saved</p>'

morphed.restore();
status.outerHTML; // => '<p>Ready</p>'
```

The options are [morphdom's](https://github.com/patrick-steele-idem/morphdom#morphdomfromnode-tonode-options--node),
and apply to that morph only. `restore()` doesn't call them. A function in them
can't call `morph()` on the same `Morphel`: that throws a `TypeError`. An option
morphdom doesn't have, such as a misspelled one, is ignored.

```js
import morphel from 'morphel';

const list = document.createElement('ul');
list.className = 'cart';

morphel(list, '<ul><li>Mug</li></ul>', { childrenOnly: true });
list.outerHTML; // => '<ul class="cart"><li>Mug</li></ul>'
```

### When the tag changes

An element can't change its tag, so a target with another tag replaces the
element in the page. `el` is the node there now, and `element` is always the
original.

```js
import morphel from 'morphel';

const page = document.createElement('main');
page.innerHTML = '<a href="/cart">Cart</a>';
const link = page.firstElementChild;

const morphed = morphel(link, '<span>Cart is empty</span>');
page.innerHTML; // => '<span>Cart is empty</span>'
morphed.el === page.firstChild; // => true

morphed.restore();
page.firstChild === link; // => true
```

## Restoring

`restore()` puts back the original nodes, not copies of them, so event
listeners and references to them keep working. It never parses HTML.

```js
import morphel from 'morphel';

const card = document.createElement('div');
card.innerHTML = '<button>Buy</button>';
const buy = card.firstElementChild;

let clicks = 0;
buy.addEventListener('click', () => clicks++);

morphel(card, '<div>Sold out</div>').restore();

card.firstElementChild === buy; // => true
buy.click();
clicks; // => 1
```

It puts back:

- the element and everything inside it, in the original order
- text, comments and attributes
- form fields as the user left them: typed text, ticked boxes and choices in a
  select

It undoes every change to these, including ones made without `morph()`. Nodes
that are still in place aren't moved.

It doesn't put back:

- the element's place in the page, if something other than `morph()` moved,
  removed or replaced it
- radio buttons outside the element that a morph unticked
- focus, text selection, scroll position or files picked in a file input
- other properties set from JavaScript, or listeners you add or remove
- changes inside a shadow root or a `<template>`

A removed `<iframe>` loads again when it comes back, and so does one whose
`sandbox` or permissions changed.

On a page that enforces Trusted Types, `restore()` throws if it has to put back
an inline handler such as `onclick`, or a `srcdoc`. It stops there, which leaves
the element half restored.

A `Morphel` keeps the original nodes in memory until you let go of it.

## Untrusted HTML

`morph()` adds HTML to the page as it is, so it can run code. Sanitize HTML you
don't trust first. See the [security policy](./SECURITY.md).

## Credit

All the credit and praise for morphing goes to
[morphdom](https://github.com/patrick-steele-idem/morphdom).
