# Fix duplicated open setup when reopening a modal during its close timeout

**Repo:** https://github.com/reactjs/react-modal
**Title:** `[fixed] Do not re-run open setup when reopening during closeTimeoutMS`

## Summary

When a modal with `closeTimeoutMS > 0` is closed and then reopened before the
close timeout elapses, `ModalPortal.open()` used to call `beforeOpen()` again
even though the previous open cycle had never finished closing.

That duplicated the bookkeeping for the open state:

- the `bodyOpenClassName` reference count was incremented twice but removed
  once, so `document.body` kept `ReactModal__Body--open` forever (scroll lock
  never released),
- the `aria-hidden` instance counter was incremented twice but decremented
  once, so the app element stayed `aria-hidden="true"` forever (screen readers
  keep ignoring the app),
- `markForFocusLater()` pushed a second entry onto the focus-return stack, so
  when the modal finally closed, focus was returned to the modal content
  instead of the element that was focused before opening.

## Root cause

`ModalPortal.open()` ran `beforeOpen()` (body/HTML classes, aria-hidden,
portal registration) unconditionally, and only afterwards decided whether it
was reopening an instance that was still in its `--before-close` state. In that
case the previous open cycle was never closed, so none of the setup had been
released and re-running it double-counts every reference.

The guard was also `this.state.afterOpen && this.state.beforeClose`, but
`afterOpen` is only set from a `requestAnimationFrame` callback, so a reopen in
the same frame fell into the full open path and duplicated the focus setup too.
The state that actually means "the portal is still open" is `this.state.isOpen`.

## Fix

`src/components/ModalPortal.js` (`open`): if the portal is still open and in
its before-close state, only cancel the pending close timer and clear
`beforeClose`; skip `beforeOpen()` and the focus setup because they are already
in place.

## Files changed

- `src/components/ModalPortal.js` - the fix
- `specs/Modal.spec.js` - regression test
  (`returns focus to the element focused before opening after reopening during closeTimeoutMS`)

## Tests

Command:

```
CHROME_BIN=/usr/bin/google-chrome NODE_OPTIONS=--openssl-legacy-provider \
  npx cross-env NODE_ENV=test npx karma start --single-run --browsers ChromeHeadless
```

Baseline on `main` before the change:

```
SUMMARY:
✔ 104 tests completed
```

With the regression test added but without the fix (real output):

```
✖ returns focus to the element focused before opening after reopening during closeTimeoutMS
  Chrome Headless 158.0.0.0 (Linux x86_64)
expected <body class="ReactModal__Body--open"><div data-react-modal-body-trap="" tabindex="0" style="position: absolute; opacity: 0;"></div>
  + expected - actual   [assertion diff truncated by the karma log]
SUMMARY:
✔ 104 tests completed
✖ 1 test failed
```

(Actual focused element is `<body>`; expected is the `<button>` focused before
the modal opened.)

With the fix:

```
✔ returns focus to the element focused before opening after reopening during closeTimeoutMS
SUMMARY:
✔ 105 tests completed
```

`npx eslint src/` also passes with no output.

## AI contribution policy

Checked `CONTRIBUTING.md`, `README.md` and the `.github` templates: this repo
has no AI-contribution policy, neither allowing nor banning AI-assisted
contributions, so there is nothing specific to comply with beyond the normal
rules. Note that `CONTRIBUTING.md` asks for a corresponding GitHub issue for
every patch; one could not be filed or linked from this environment.
