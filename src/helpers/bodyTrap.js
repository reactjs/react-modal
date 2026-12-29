import portalOpenInstances from "./portalOpenInstances";
// Body focus trap see Issue #742

let before,
  after,
  instances = [];

/* eslint-disable no-console */
/* istanbul ignore next */
export function resetState() {
  for (let item of [before, after]) {
    if (!item) continue;
    item.parentNode && item.parentNode.removeChild(item);
  }
  before = after = null;
  instances = [];
}

/* istanbul ignore next */
export function log() {
  console.log("bodyTrap ----------");
  console.log(instances.length);
  for (let item of [before, after]) {
    let check = item || {};
    console.log(check.nodeName, check.className, check.id);
  }
  console.log("edn bodyTrap ----------");
}
/* eslint-enable no-console */

function focusContent() {
  if (instances.length === 0) {
    if (process.env.NODE_ENV !== "production") {
      // eslint-disable-next-line no-console
      console.warn(`React-Modal: Open instances > 0 expected`);
    }
    return;
  }
  instances[instances.length - 1].focusContent();
}

function createTrap(ownerDocument, attribute) {
  const trap = ownerDocument.createElement("div");
  trap.setAttribute(attribute, "");
  trap.style.position = "absolute";
  trap.style.opacity = "0";
  trap.setAttribute("tabindex", "0");
  trap.addEventListener("focus", focusContent);
  return trap;
}

// A Tab keydown inside an iframe never reaches the modal. Catch the browser's
// next focus stop on either side of the overlay, before it reaches a sibling
// of the portal. The body traps still handle re-entry from browser chrome.
export function trapPortal(overlay) {
  const { ownerDocument, parentNode } = overlay;
  const start = createTrap(ownerDocument, "data-react-modal-portal-trap");
  const end = createTrap(ownerDocument, "data-react-modal-portal-trap");
  parentNode.insertBefore(start, overlay);
  parentNode.insertBefore(end, overlay.nextSibling);

  return () => {
    for (const trap of [start, end]) {
      trap.removeEventListener("focus", focusContent);
      if (trap.parentNode) trap.parentNode.removeChild(trap);
    }
  };
}

function bodyTrap(eventType, openInstances) {
  if (!before && !after) {
    before = createTrap(document, "data-react-modal-body-trap");
    after = createTrap(document, "data-react-modal-body-trap");
  }

  instances = openInstances;

  if (instances.length > 0) {
    // Add focus trap
    if (document.body.firstChild !== before) {
      document.body.insertBefore(before, document.body.firstChild);
    }
    if (document.body.lastChild !== after) {
      document.body.appendChild(after);
    }
  } else {
    // Remove focus trap
    if (before.parentElement) {
      before.parentElement.removeChild(before);
    }
    if (after.parentElement) {
      after.parentElement.removeChild(after);
    }
  }
}

portalOpenInstances.subscribe(bodyTrap);
