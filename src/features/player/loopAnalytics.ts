import { track } from '../../lib/analytics';
import type { LoopSessionEvent } from './loopSession';

/** Sends a LoopSession event to analytics. */
export function trackLoopSessionEvent(event: LoopSessionEvent): void {
  switch (event.type) {
    case 'select':
      track('loop_select', { source: event.source });
      // The old name, until reports have moved to loop_select.
      track('loop_play');
      break;
    case 'edit_open':
      track('loop_edit_open', { is_new: event.isNew });
      break;
    case 'edit_cancel':
      track('loop_edit_cancel', { changed: event.changed });
      break;
    case 'edit_cancel_undo':
      track('loop_edit_cancel_undo');
      break;
  }
}
