import { EMPTY_SELECTION, isSelectable, pruneSelection, selectOnly, selectionSummary, toggleBlock } from './blockSelection';

const MIN = 60 * 1000;
const at = (hour, minute) => new Date(2026, 11, 1, hour, minute).getTime();
const block = (hour, minute, minutes, type = 'appWindow') => ({ timestamp: at(hour, minute), duration: minutes * MIN, type });

const outlook = block(9, 0, 15);
const word = block(9, 15, 60);
const excel = block(10, 15, 30);
const inactive = block(10, 45, 15, 'inactive');
const running = block(11, 0, 15, 'tracking');
const day = [outlook, word, excel, inactive];

describe('toggleBlock', () => {
  it('adds a block and removes it on the second click', () => {
    const once = toggleBlock(EMPTY_SELECTION, word.timestamp);
    expect([...once]).toEqual([word.timestamp]);
    expect(toggleBlock(once, word.timestamp).size).toBe(0);
  });

  it('keeps the other selected blocks', () => {
    const selection = toggleBlock(toggleBlock(EMPTY_SELECTION, word.timestamp), excel.timestamp);
    expect([...selection].sort()).toEqual([word.timestamp, excel.timestamp].sort());
  });

  it('does not change the given selection', () => {
    const selection = new Set([word.timestamp]);
    toggleBlock(selection, excel.timestamp);
    expect([...selection]).toEqual([word.timestamp]);
  });
});

describe('selectOnly (double-click)', () => {
  it('leaves only this block selected', () => {
    expect([...selectOnly(excel.timestamp)]).toEqual([excel.timestamp]);
  });

  it('ends with only the block after the clicks of a double-click', () => {
    // A double-click fires click, click, dblclick.
    let selection = new Set([outlook.timestamp, word.timestamp]);
    selection = toggleBlock(selection, excel.timestamp);
    selection = toggleBlock(selection, excel.timestamp);
    selection = selectOnly(excel.timestamp);
    expect([...selection]).toEqual([excel.timestamp]);
  });
});

describe('selectionSummary', () => {
  it('is empty without a selection', () => {
    expect(selectionSummary(EMPTY_SELECTION, day)).toEqual({ count: 0, duration: 0 });
  });

  it('adds up the durations of the selected blocks', () => {
    const selection = new Set([word.timestamp, excel.timestamp, outlook.timestamp]);
    expect(selectionSummary(selection, day)).toEqual({ count: 3, duration: 105 * MIN });
  });

  it('counts an inactive block like any other', () => {
    const selection = new Set([excel.timestamp, inactive.timestamp]);
    expect(selectionSummary(selection, day)).toEqual({ count: 2, duration: 45 * MIN });
  });

  it('uses the current duration of a block that grew by merging', () => {
    const selection = new Set([excel.timestamp]);
    const grown = [outlook, word, { ...excel, duration: 45 * MIN }];
    expect(selectionSummary(selection, grown)).toEqual({ count: 1, duration: 45 * MIN });
  });

  it('ignores keys whose block is no longer shown', () => {
    const selection = new Set([word.timestamp, at(14, 0)]);
    expect(selectionSummary(selection, day)).toEqual({ count: 1, duration: 60 * MIN });
  });

  it('never counts the running block', () => {
    const selection = new Set([running.timestamp, word.timestamp]);
    expect(selectionSummary(selection, [...day, running])).toEqual({ count: 1, duration: 60 * MIN });
  });
});

describe('pruneSelection', () => {
  it('returns the same set when every block is still shown', () => {
    const selection = new Set([word.timestamp]);
    expect(pruneSelection(selection, day)).toBe(selection);
    expect(pruneSelection(EMPTY_SELECTION, [])).toBe(EMPTY_SELECTION);
  });

  it('drops blocks that are gone', () => {
    const selection = new Set([word.timestamp, excel.timestamp]);
    expect([...pruneSelection(selection, [outlook, word])]).toEqual([word.timestamp]);
  });
});

describe('isSelectable', () => {
  it('excludes only the running block', () => {
    expect(day.every(isSelectable)).toBe(true);
    expect(isSelectable(running)).toBe(false);
  });
});
