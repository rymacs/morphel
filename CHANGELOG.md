# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
follows [Semantic Versioning](https://semver.org/).

## [0.3.0] - 2026-12-21

### Breaking

- `restore()` puts back the original nodes instead of rebuilding them from
  saved HTML. Listeners and references keep working, and form fields go back to
  what the user had typed or chosen instead of their HTML defaults.
- `originalHTML` is gone, as restoring no longer uses it. Read
  `element.outerHTML` before morphing if you need the markup.
- `el` is the node now in the page, which is another one after a morph changes
  the tag. Its type is `ChildNode`. `element` is still the original.
- The package has an exports map, so files inside `dist` can't be imported by
  path, and `src` is no longer published.
- An empty string, an empty fragment or a document as the target throws a
  `TypeError` that says so. So does anything that isn't a node, and
  `new Morphel()` with anything but an element. An empty string still empties
  `<body>`.
- HTML that starts with text or a comment morphs the element to the first
  element after it, as a fragment already did, not to that text or comment.
- Calling `morph()` from one of its own options, on the same `Morphel`, throws a
  `TypeError`. It could lose the element.
- The build targets ES2022 instead of ES5, and requires Node 22.13 or later.

### Added

- The `MorphOptions` type is exported, and has morphdom's `addChild` and
  `skipFromChildren`. Its functions get an `Element`, as SVG elements are passed
  too, and `addChild` gets a `Node`, as text and comments are.
- `morphel()` keeps the type of the element you pass in.
- npm keywords and a clearer description, so the package is easier to find.

### Fixed

- `restore()` works after a morph changes the element's tag. It used to do
  nothing.
- An element morphed into its own text or comment can be restored. It used to be
  lost from the page. Text or a comment used as the target stays where it is.
- Restoring many attributes takes a fraction of the time.
- Restoring an iframe loads it again if its `sandbox` or permissions changed, so
  they apply to the page in it. It no longer requests a `src` that a `srcdoc`
  hides, and the text of a `<meta>` can't turn into a redirect.
- Restoring an element inside an SVG, such as a `<g>`, gives it SVG children
  again, so they draw.
- `import morphel from 'morphel'` gives the function in Node's ES modules, not
  an object holding it.
- Restoring `<body>` could remove it from the page with morphdom older than
  2.7.8, which is now the oldest version allowed.

## [0.2.2] - 2026-12-20

### Changed

- Links point at the `rymacs` GitHub account, which `macdonaldr93` was
  renamed to.

## [0.2.1] - 2023-05-26

### Fixed

- The source no longer uses a type-only import.

## [0.2.0] - 2023-05-25

### Breaking

- The `Morphel` class is a named export: change `import Morphel from 'morphel'`
  to `import { Morphel } from 'morphel'`.

### Added

- `morphel()`, a function that takes the same arguments as morphdom.

## [0.1.4] - 2023-05-25

### Changed

- The README has a badge for the build.

## [0.1.3] - 2023-05-25

### Fixed

- The package includes the `dist` folder.

## 0.1.1 - 2023-05-25

First version.

[0.3.0]: https://github.com/rymacs/morphel/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/rymacs/morphel/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/rymacs/morphel/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/rymacs/morphel/compare/v0.1.4...v0.2.0
[0.1.4]: https://github.com/rymacs/morphel/compare/v0.1.3...v0.1.4
[0.1.3]: https://github.com/rymacs/morphel/compare/v0.1.1...v0.1.3
