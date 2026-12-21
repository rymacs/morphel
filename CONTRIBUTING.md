# Contributing

Thanks for helping out. Bug reports and pull requests are welcome on
[GitHub](https://github.com/rymacs/morphel).

## Setup

You need Node 22.22.2 or later (24.15 or later on Node 24) and the npm that
comes with it: some dev tools need it, and the committed `.npmrc` sets
`engine-strict`, so `npm ci` fails on older versions. The published package
itself supports Node 22.13 and later.

```sh
npm ci
```

The committed `.npmrc` turns off dependency install scripts and saves exact
versions; nothing in the toolchain needs an install script.

## Checks

```sh
npm run check       # everything below, as CI runs it
npm run lint        # eslint, knip and prettier (`npm run format` fixes formatting)
npm run typecheck
npm run test:types  # type tests
npm test            # vitest, including the code samples in the README
npm run test:dist   # build, then run the tests against dist
npm run check:package
npm run size        # bundle size limits
```

Please add a test for any bug fix or new behaviour.

`test/properties.test.ts` restores random elements after random morphs. A weekly
workflow runs it with a new seed, then with the newest morphdom. To rerun a
failure, use its seed and number of runs:

```sh
FUZZ_SEED=12 FUZZ_RUNS=50000 npm test
```

Code samples fenced as `js` or `ts` in the README run as tests. A line ending
in `// => value` checks what the expression gives.

## Commits

Use one-line [conventional commits](https://www.conventionalcommits.org/),
e.g. `fix(morphel): restore the element after a morph changes its tag`.
