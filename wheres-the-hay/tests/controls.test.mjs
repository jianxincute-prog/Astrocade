import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
function between(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  assert.ok(start !== -1 && end > start, `missing ${startMarker}`);
  return html.slice(start, end);
}

// Keyboard (PC): browser shortcuts stay with the browser, panels block the world, Esc closes them.
assert.match(html, /if \(event\.ctrlKey \|\| event\.metaKey \|\| event\.altKey\) return;/, "Ctrl/Cmd/Alt combinations are never taken over");
assert.match(html, /if \(key === "escape" && isModalOpen\(\)\) \{[\s\S]{0,160}closeUpgradePanel\(\);\s*closeLeaderboard\(\);/, "Esc closes an open panel");
assert.match(html, /if \(isModalOpen\(\)\) return;\s*const movementKeys/, "no walking, E or U behind an open panel");
assert.match(html, /listen\(document, "visibilitychange", \(\) => \{ if \(document\.hidden\) clearInputs\(\); \}\);/, "held keys are released when the tab is hidden");
assert.match(html, /listen\(window, "blur", clearInputs\);/, "held keys are released when the window loses focus");
assert.match(html, /gameUI\.actionButton\.blur\(\);/, "a mouse click does not leave the action button focused for Space/Enter");

// Pointer (mouse and touch share the canvas): a cancelled touch is not a tap, a second finger does not steal the drag, touch has a wider tap slop.
assert.match(html, /listen\(canvas, "pointercancel", onCanvasPointerCancel\);/, "pointercancel is not handled as a tap");
assert.match(html, /listen\(canvas, "lostpointercapture", onCanvasPointerCancel\);/, "a lost capture drops the pointer");
assert.match(html, /function onCanvasPointerCancel\(event\) \{[\s\S]{0,400}worldPointer = null;/, "the cancel handler clears the pointer without a tap");
assert.match(html, /if \(worldPointer && worldPointer\.pointerId !== event\.pointerId\) return;/, "a second pointer is ignored while one is down");
assert.match(html, /totalDistance > \(worldPointer\.touch \? 12 : 6\)/, "tap slop: 12 px touch, 6 px mouse");
assert.match(html, /touch: event\.pointerType !== "mouse"/, "the pointer remembers its type");
assert.match(html, /listen\(gameWorld, "contextmenu", \(event\) => \{ if \(!isEditMode\) event\.preventDefault\(\); \}\);/, "no context menu or long-press menu over the game");

// Device split: the joystick exists only on touch devices, the hint text follows the device, keys and stick add up and are clamped.
assert.match(html, /const supportsTouch = touchControls = \(\(\) => \{/, "touch detection feeds the hint");
assert.match(html, /gameUI\.joystickBase\.style\.display = supportsTouch \? "flex" : "none";/, "the joystick is hidden without touch");
assert.match(html, /showToast\(touchControls\s*\? "Gerak dengan stik · ketuk jarum terbuka untuk memilih\."\s*: "WASD atau panah untuk jalan · klik jarum terbuka · E aksi · U upgrade\."/, "each device gets its own hint");
assert.match(html, /if \(length > 1\) \{\s*moveX \/= length;\s*moveY \/= length;/, "stick plus keys never exceeds full speed");
assert.match(html, /listen\(canvas, "wheel", onWheel, \{ passive: false \}\);/, "the wheel zooms on the canvas only");
assert.match(html, /touch-action: none;/, "the page does not pan or pinch-zoom by itself");

// Translations of the two hints.
const i18n = vm.createContext({});
vm.runInContext(`${between("/* i18n:start */", "/* i18n:end */")}\nglobalThis.api = { translateString };`, i18n);
for (const text of ["Gerak dengan stik · ketuk jarum terbuka untuk memilih.", "WASD atau panah untuk jalan · klik jarum terbuka · E aksi · U upgrade."]) {
  for (const lang of ["en", "ar"]) assert.notEqual(i18n.api.translateString(text, lang), text, `${lang}: ${text}`);
}

console.log("controls: keyboard, pointer, touch and device split passed");
