# Security policy

## Supported versions

| Version | Supported |
| ------- | --------- |
| 0.3.x   | Yes       |
| < 0.3   | No        |

## Security model

The HTML, nodes and options you pass in are trusted.

- **Targets aren't sanitized.** `morph()` adds the target's elements and
  attributes to the page as they are, so `<img src="x" onerror="…">` in a
  string runs its code. Sanitize HTML you don't trust before you pass it in.
- **Restoring doesn't parse HTML.** `restore()` puts back the original nodes and
  attributes. Text that was safe in the page can't turn into markup on the way
  back. An iframe gets its `sandbox` back before the page it holds, and loads
  that page again if the `sandbox` had changed.
- **Only the element is changed.** A morph or a restore changes the element and
  what's inside it, or replaces it when the tag changes. A target node that is
  in the page can lose its children to the element, and ticking a radio button
  unticks the rest of its group, wherever they are.

A way for `restore()` to add markup or code that wasn't in the original element
is a vulnerability. Report a problem in how a target is morphed to
[morphdom](https://github.com/patrick-steele-idem/morphdom).

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's
[private vulnerability reporting](https://github.com/rymacs/morphel/security/advisories/new),
not in a public issue. Include the version, a description of the problem and,
if you can, a small example that reproduces it. You'll get a reply when the
report has been looked at, and credit in the advisory if you'd like it.
