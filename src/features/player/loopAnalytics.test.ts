import { beforeEach, describe, expect, it, vi } from 'vitest';
import { track } from '../../lib/analytics';
import { trackLoopSessionEvent } from './loopAnalytics';

vi.mock('../../lib/analytics', () => ({ track: vi.fn() }));

describe('trackLoopSessionEvent', () => {
  beforeEach(() => vi.mocked(track).mockClear());

  it('sends loop_select with its source, and loop_play for old reports', () => {
    trackLoopSessionEvent({ type: 'select', source: 'timeline' });
    expect(vi.mocked(track).mock.calls).toEqual([['loop_select', { source: 'timeline' }], ['loop_play']]);
  });

  it('sends the edit events', () => {
    trackLoopSessionEvent({ type: 'edit_open', isNew: true });
    trackLoopSessionEvent({ type: 'edit_cancel', changed: false });
    trackLoopSessionEvent({ type: 'edit_cancel_undo' });
    expect(vi.mocked(track).mock.calls).toEqual([
      ['loop_edit_open', { is_new: true }],
      ['loop_edit_cancel', { changed: false }],
      ['loop_edit_cancel_undo'],
    ]);
  });
});
