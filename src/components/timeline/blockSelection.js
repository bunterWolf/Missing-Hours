// Selection of timeline blocks and the sum of their durations (Claude Design canvas, artboard
// "Auswahl Kalkulation · Klick-Dummy"). The sum is typed into time sheets and invoices, so it is
// always computed from the blocks that are shown as selected right now, never cached.
// A block is identified by its start time: blocks of one day never share one, and a block that
// grows by merging with the next interval keeps it. The running block is not selectable.

export const EMPTY_SELECTION = new Set();

export const selectionKey = (event) => event.timestamp;

export const isSelectable = (event) => event.type !== 'tracking';

// Click: adds the block, or removes it when it was selected.
export function toggleBlock(selection, key) {
  const next = new Set(selection);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

// Double-click: only this block.
export function selectOnly(key) {
  return new Set([key]);
}

// Drops keys whose block is gone (re-aggregation can merge or split blocks). Returns the same
// set when nothing changed, so a state update with it does not render again.
export function pruneSelection(selection, events) {
  if (selection.size === 0) return selection;
  const shown = new Set(events.filter(isSelectable).map(selectionKey));
  const next = new Set([...selection].filter((key) => shown.has(key)));
  return next.size === selection.size ? selection : next;
}

// Number of selected blocks and their total duration in ms, counted only over shown blocks.
export function selectionSummary(selection, events) {
  let count = 0;
  let duration = 0;
  for (const event of events) {
    if (isSelectable(event) && selection.has(selectionKey(event))) {
      count += 1;
      duration += event.duration;
    }
  }
  return { count, duration };
}
