// Layout check that runs in the app's page: UI texts that are cut off, wrap, stick out of the window
// or are covered. Shared by scripts/screenshots.js (all states, all languages) and
// scripts/store-screenshots.js (the Store motifs).
// Single-line UI texts that come from the language files. User data such as window titles may be
// shortened with an ellipsis by design and is not checked, nor is the sample-data hint in the footer
// (development only; it gives way first by design).
const CHECKED_TEXT = [
  '.wm-titlebar-title',
  '.wm-date-nav-label',
  '.wm-button-label',
  '.wm-segmented-option',
  '.wm-interval-pill-label',
  '.wm-timeline-empty',
  '.wm-timeline-event--inactive .wm-timeline-event-title',
  '.wm-tracking-status',
  '.wm-timeline-event-duration',
  '.wm-selection-sum-label',
  '.wm-selection-sum-total',
  '.wm-timeline-hour-label',
  '.wm-day-summary-value',
  '.wm-day-summary-label',
  '.wm-settings-title',
  '.wm-setting-row-title',
  '.wm-settings-website',
  '.wm-settings-version',
  // Onboarding (buttons are covered by .wm-button-label): help lines, captions and the labels in the
  // pictures stay on one line. M2's help line may wrap (WRAPPING_TEXT).
  '.wm-onboarding-help:not(.wm-onboarding-help--wrapping)',
  '.wm-onboarding-caption',
  '.wm-illustration-event .wm-timeline-event-title',
  '.wm-illustration-axis',
  '.wm-illustration-window-title',
  '.wm-illustration-row-name',
  '.wm-illustration-dialog-button',
];

// Onboarding texts that may break over several lines: the design wraps headings and body texts, M2's
// help line, Apple's list name on M2 (cannot be shortened) and the text in the macOS dialog sketch.
// findWrappingTextProblems checks that they are neither cut off, nor outside the window, nor covered.
const WRAPPING_TEXT = [
  '.wm-onboarding-title',
  '.wm-onboarding-text',
  '.wm-onboarding-help--wrapping',
  '.wm-illustration-list-title',
  '.wm-illustration-dialog-text',
];

// Runs in the page: texts that are cut off, wrap onto a second line, stick out of the window, or
// lie under another element. Widths are compared unrounded: an ellipsis appears even when the text
// is only a fraction of a pixel too wide, which scrollWidth/clientWidth (whole pixels) miss.
function findLayoutProblems(selectors) {
  const problems = [];
  // The boxes of the text itself (not of elements inside it, such as a dot next to a label). Inside each
  // function: page.evaluate serializes only that function.
  function textNodeRects(el) {
    const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      rects.push(...range.getClientRects());
    }
    return rects.filter((r) => r.width > 0);
  }
  const describe = (el) => `${el.className.split(' ')[0]} "${el.textContent.trim()}"`;
  // Measured with the ellipsis switched off: an ellipsized text reports only its visible part.
  const textRects = (el) => {
    const { textOverflow } = el.style;
    el.style.textOverflow = 'clip';
    const rects = textNodeRects(el);
    el.style.textOverflow = textOverflow;
    return rects;
  };
  // Next to the sample-data hint (development only) the footer is narrower than in the real app;
  // the long-day shot checks the footer without it, the Store images hide the hint (display: none).
  const mockHint = document.querySelector('.wm-footer-mock');
  const devFooter = Boolean(mockHint) && getComputedStyle(mockHint).display !== 'none';
  const visibleArea = (el) => {
    const scroller = el.closest('.wm-timeline');
    return scroller ? scroller.getBoundingClientRect() : { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  };

  for (const el of document.querySelectorAll(selectors.join(','))) {
    const rects = textRects(el);
    const style = getComputedStyle(el);
    if (!el.textContent.trim() || !rects.length || style.visibility !== 'visible') continue;
    if (devFooter && el.closest('.wm-footer')) continue;
    const box = el.getBoundingClientRect();
    const contentWidth = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const textWidth = Math.max(...rects.map((r) => r.right)) - Math.min(...rects.map((r) => r.left));
    const lines = new Set(rects.map((r) => Math.round(r.bottom))).size;

    // A clipping parent cuts at its padding box; a button (fixed width, overflow: hidden) must keep
    // its padding too, or the label looks squeezed against the edge.
    let parentOverflow = 0;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ps = getComputedStyle(p);
      if (ps.overflowX === 'visible') continue;
      const pr = p.getBoundingClientRect();
      const keepPadding = p.classList.contains('wm-button');
      const left = pr.left + parseFloat(ps.borderLeftWidth) + (keepPadding ? parseFloat(ps.paddingLeft) : 0);
      const right = pr.right - parseFloat(ps.borderRightWidth) - (keepPadding ? parseFloat(ps.paddingRight) : 0);
      const textLeft = Math.min(...rects.map((r) => r.left));
      const textRight = Math.max(...rects.map((r) => r.right));
      parentOverflow = Math.max(left - textLeft, textRight - right);
      break;
    }

    if (lines > 1) problems.push(`wraps: ${describe(el)}`);
    else if (style.overflow !== 'visible' && textWidth > contentWidth + 0.05) {
      problems.push(`cut off by ${(textWidth - contentWidth).toFixed(1)}px: ${describe(el)}`);
    } else if (parentOverflow > 0.05) {
      problems.push(`cut off by its container by ${parentOverflow.toFixed(1)}px: ${describe(el)}`);
    }
    if (box.right > innerWidth + 1 || box.left < -1) problems.push(`outside the window: ${describe(el)}`);

    // Covered: the end of the text must be the topmost element there. The open zoom choice covers
    // the date on purpose, and it lets the pointer through, so hit testing cannot check its own texts.
    if (el.closest('.wm-interval-pill')) continue;
    const last = rects[rects.length - 1];
    const x = Math.min(last.right, box.right) - 1;
    const y = last.top + last.height / 2;
    const area = visibleArea(el);
    if (x < area.left || x > area.right || y < area.top || y > area.bottom) continue;
    const hit = document.elementFromPoint(x, y);
    // An ancestor as hit means el lets the pointer through (pointer-events: none); it is not covered.
    // The selection sum floats over the timeline on purpose.
    const coveredOnPurpose = hit?.closest('.wm-interval-pill') || (hit?.closest('.wm-selection-sum') && el.closest('.wm-timeline'));
    if (hit && !el.contains(hit) && !hit.contains(el) && !coveredOnPurpose) {
      problems.push(`covered by ${hit.className.split(' ')[0] || hit.tagName}: ${describe(el)}`);
    }
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page scrolls horizontally');
  return problems;
}

// Runs in the page: texts that may wrap (WRAPPING_TEXT) but must show completely: every line inside the
// window, inside its clipping container, not sticking out of its own box (a long word) and not under
// another element. The scrolling onboarding body counts as cut off (it must never need to scroll).
function findWrappingTextProblems(selectors) {
  const problems = [];
  // The boxes of the text itself (not of elements inside it, such as a dot next to a label). Inside each
  // function: page.evaluate serializes only that function.
  function textNodeRects(el) {
    const rects = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      rects.push(...range.getClientRects());
    }
    return rects.filter((r) => r.width > 0);
  }
  const describe = (el) => `${el.className.split(' ')[0]} "${el.textContent.trim()}"`;
  for (const el of document.querySelectorAll(selectors.join(','))) {
    if (!el.textContent.trim() || getComputedStyle(el).visibility !== 'visible') continue;
    const rects = textNodeRects(el);
    if (!rects.length) continue;
    const box = el.getBoundingClientRect();

    if (rects.some((r) => r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)) {
      problems.push(`outside the window: ${describe(el)}`);
    }
    if (rects.some((r) => r.right > box.right + 0.5 || r.left < box.left - 0.5)) {
      problems.push(`sticks out of its box: ${describe(el)}`);
    }
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === 'visible' && getComputedStyle(p).overflowX === 'visible') continue;
      const pr = p.getBoundingClientRect();
      if (p.scrollHeight > p.clientHeight + 1 || rects.some((r) => r.bottom > pr.bottom + 0.5 || r.top < pr.top - 0.5)) {
        problems.push(`cut off by its container: ${describe(el)}`);
      }
      break;
    }
    for (const r of rects) {
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (x < 0 || x > innerWidth || y < 0 || y > innerHeight) continue;
      const hit = document.elementFromPoint(x, y);
      if (hit && !el.contains(hit)) {
        problems.push(`covered by ${hit.className.split(' ')[0] || hit.tagName}: ${describe(el)}`);
        break;
      }
    }
  }
  if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('page scrolls horizontally');
  return problems;
}

module.exports = {
  CHECKED_TEXT, WRAPPING_TEXT, findLayoutProblems, findWrappingTextProblems,
};
