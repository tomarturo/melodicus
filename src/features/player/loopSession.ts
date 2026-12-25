import { useEffect, useState, useSyncExternalStore } from 'react';
import type { LoopTimes, NewSection, Section } from '../sections/types';
import type { PlayerController } from './playerController';
import { newLoopRange } from './timeline/timelineGeometry';

/** A loop being edited, before it's saved. */
export interface LoopDraft {
  name: string;
  start_time: number;
  end_time: number;
}

export interface EditSession {
  /** The saved loop being edited, or null for a new one. */
  sectionId: string | null;
  draft: LoopDraft;
  /** The loop as editing began, to tell whether anything has changed. */
  original: LoopDraft;
  /** What was selected before editing began: where Cancel goes back to. */
  returnToId: string | null;
}

export interface LoopSessionState {
  /** The selected saved loop, or null for Full track. */
  selectedId: string | null;
  /** The loop being edited, or null outside edit mode. */
  edit: EditSession | null;
  /**
   * Asks the timeline to show a loop: zoomed to fit it, or zoomed all the way
   * out for null. `seq` goes up with each request, so asking twice for the
   * same loop still counts.
   */
  focus: { seq: number; target: LoopTimes | null };
}

type Listener = () => void;

const draftOf = (section: Section): LoopDraft => ({
  name: section.name ?? '',
  start_time: section.start_time,
  end_time: section.end_time,
});

/** True when a draft differs from how it started: a new name, start or end. */
export const isDraftChanged = ({ draft, original }: EditSession): boolean =>
  draft.name.trim() !== original.name.trim() ||
  draft.start_time !== original.start_time ||
  draft.end_time !== original.end_time;

/** The draft as it's stored: surrounding spaces trimmed, and no name rather than an empty one. */
export const draftToSection = ({ name, start_time, end_time }: LoopDraft): NewSection => ({
  name: name.trim() || null,
  start_time,
  end_time,
});

/**
 * What the loop player has selected and what it's editing. It sits on top of
 * PlayerController, which still owns playback and the loop that repeats: this
 * decides which loop that is.
 *   - Selecting a loop plays it from its start; Full track plays the whole song.
 *   - Editing plays the draft, which repeats as it's moved, so you hear each change.
 * Saving is the page's job (it has the storage), which then calls finishEdit.
 */
/**
 * What someone did, for analytics. The session reports these because it is
 * the one place that sees every selection, whether it came from a card or a
 * tap on the timeline.
 */
export type LoopSessionEvent =
  | { type: 'select'; source: SelectSource }
  | { type: 'edit_open'; isNew: boolean }
  | { type: 'edit_cancel'; changed: boolean }
  | { type: 'edit_cancel_undo' };

/** Where a selection came from: a card (or the arrow keys, which step through the cards) or the timeline. */
export type SelectSource = 'card' | 'timeline' | 'overview' | 'path';

export type LoopSessionReporter = (event: LoopSessionEvent) => void;

export class LoopSession {
  private state: LoopSessionState = { selectedId: null, edit: null, focus: { seq: 0, target: null } };
  /** The selected loop's bounds, to find it again if its id changes (see syncSections). */
  private selectedTimes: LoopTimes | null = null;
  private listeners = new Set<Listener>();

  constructor(
    private readonly controller: PlayerController,
    private readonly report: LoopSessionReporter = () => {},
  ) {}

  // Arrow functions so they can be passed to useSyncExternalStore unbound.
  getState = (): LoopSessionState => this.state;
  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Selects a saved loop and plays it from its start. */
  select(section: Section, source: SelectSource = 'card') {
    if (this.state.edit) return;
    this.report({ type: 'select', source });
    this.setSelected(section, true);
    this.controller.jumpToLoop(section.start_time, section.end_time, section.id);
  }

  /**
   * Back to the whole song, without moving playback. The timeline zooms out,
   * unless `keepView` (a tap on the track, which shouldn't move it).
   */
  selectFullTrack({ keepView = false }: { keepView?: boolean } = {}) {
    if (this.state.edit) return;
    this.setSelected(null, !keepView);
    this.controller.clearLoop();
  }

  /**
   * A tap on the timeline, at `time`, on `hit` (the loop it landed on, see
   * hitLoop). In view mode a tap on a loop that isn't selected selects it, and
   * any other tap seeks there; outside the selected loop, that also goes back
   * to Full track. While editing, a tap seeks, but only inside the draft.
   */
  tapTimeline(time: number, hit: Section | null) {
    const { edit, selectedId } = this.state;
    if (edit) {
      const { start_time, end_time } = edit.draft;
      this.controller.seek(Math.min(Math.max(time, start_time), end_time - 0.05));
      return;
    }
    if (hit && hit.id !== selectedId) {
      this.select(hit, 'timeline');
      return;
    }
    const { duration } = this.controller.getState();
    const target = Math.min(Math.max(time, 0), duration ?? Infinity);
    const selected = this.selectedTimes;
    if (selected && (target < selected.start_time || target > selected.end_time)) this.selectFullTrack({ keepView: true });
    this.controller.seek(target);
  }

  /**
   * Where the playhead can be dragged: inside the loop being edited, or the
   * selected loop, which stays selected; on Full track, the whole song.
   */
  scrubRange(): { min: number; max: number } {
    const { edit } = this.state;
    const bounds = edit?.draft ?? this.selectedTimes;
    if (bounds) return { min: bounds.start_time, max: Math.max(bounds.start_time, bounds.end_time - 0.05) };
    return { min: 0, max: this.controller.getState().duration ?? 0 };
  }

  /** The playhead dragged to `time`, kept inside scrubRange. */
  scrubTo(time: number) {
    const { min, max } = this.scrubRange();
    this.controller.scrubTo(Math.min(Math.max(time, min), max));
  }

  /** The playhead let go. */
  endScrub() {
    this.controller.endScrub();
  }

  /**
   * Opens a saved loop for editing, or, with no section, starts a new one: the
   * seconds just played (see newLoopRange). Either way the draft plays from
   * its start. Does nothing for a new loop until the song's length is known.
   */
  openEdit(section?: Section) {
    if (this.state.edit) return;
    let draft: LoopDraft;
    if (section) {
      draft = draftOf(section);
    } else {
      const { duration } = this.controller.getState();
      if (!duration) return;
      draft = { name: '', ...newLoopRange(this.controller.getTime(), duration) };
    }
    const returnToId = this.state.selectedId;
    this.report({ type: 'edit_open', isNew: !section });
    this.update({
      selectedId: section ? section.id : returnToId,
      edit: { sectionId: section?.id ?? null, draft, original: draft, returnToId },
      focus: this.focusOn(draft),
    });
    if (section) {
      // Editing the loop that's playing shouldn't interrupt it.
      this.controller.resetLoop(draft.start_time, draft.end_time, section.id);
      this.keepInside(draft);
    } else {
      this.controller.startNewLoop(draft.start_time, draft.end_time);
      this.controller.seek(draft.start_time);
    }
  }

  renameDraft(name: string) {
    const { edit } = this.state;
    if (!edit) return;
    this.update({ edit: { ...edit, draft: { ...edit.draft, name } } });
  }

  /** Live updates while a handle or the loop is dragged. Playback is muted until endMove. */
  moveDraft({ start_time, end_time }: Pick<LoopDraft, 'start_time' | 'end_time'>) {
    const { edit } = this.state;
    if (!edit) return;
    this.update({ edit: { ...edit, draft: { ...edit.draft, start_time, end_time } } });
    this.controller.previewLoop(start_time, end_time);
  }

  /** The end of a drag: sound comes back, and playback jumps into the loop if the move left it outside. */
  endMove() {
    const { edit } = this.state;
    if (!edit) return;
    this.controller.endLoopPreview();
    this.keepInside(edit.draft);
  }

  /**
   * Cancel: leaves edit mode without saving (see closeEdit). Returns the
   * session, for Undo (see reopenEdit).
   */
  cancelEdit(sections: Section[]): EditSession | null {
    const { edit } = this.state;
    if (!edit) return null;
    this.report({ type: 'edit_cancel', changed: isDraftChanged(edit) });
    return this.closeEdit(sections);
  }

  /**
   * Leaves edit mode without saving, when the person didn't ask to cancel
   * (Delete, say). A saved loop goes back to its saved bounds and stays
   * selected; a new loop returns to what was selected before.
   */
  closeEdit(sections: Section[]): EditSession | null {
    const { edit } = this.state;
    if (!edit) return null;
    const back = sections.find((section) => section.id === (edit.sectionId ?? edit.returnToId)) ?? null;
    this.update({ edit: null });
    this.setSelected(back, true);
    if (back) this.controller.resetLoop(back.start_time, back.end_time, back.id);
    else this.controller.clearLoop();
    return edit;
  }

  /** Undo after a Cancel: back into edit mode with the draft as it was. */
  reopenEdit(session: EditSession) {
    if (this.state.edit) return;
    this.report({ type: 'edit_cancel_undo' });
    this.update({
      edit: session,
      selectedId: session.sectionId ?? session.returnToId,
      focus: this.focusOn(session.draft),
    });
    this.controller.jumpToLoop(session.draft.start_time, session.draft.end_time, session.sectionId);
  }

  /** After the page has saved the draft: leaves edit mode with the saved loop selected, still playing. */
  finishEdit(saved: Section) {
    this.update({ edit: null });
    this.setSelected(saved, true);
    this.controller.resetLoop(saved.start_time, saved.end_time, saved.id);
  }

  /**
   * Keeps the selection pointing at a loop that exists, when the saved loops
   * change. A loop from a share link gets a new id when the song is saved, so
   * a selected loop that's gone is looked for by its bounds first; if none
   * matches (it was deleted), the selection falls back to Full track.
   */
  syncSections(sections: Section[]) {
    const { selectedId, edit } = this.state;
    if (edit || selectedId === null) return;
    if (sections.some((section) => section.id === selectedId)) return;
    const times = this.selectedTimes;
    const moved = times && sections.find((section) => section.start_time === times.start_time && section.end_time === times.end_time);
    if (moved) {
      this.update({ selectedId: moved.id });
      this.controller.setLoopOrigin(moved.id);
    } else {
      this.selectFullTrack();
    }
  }

  private setSelected(section: Section | null, focus: boolean) {
    this.selectedTimes = section && { start_time: section.start_time, end_time: section.end_time };
    this.update({ selectedId: section?.id ?? null, ...(focus ? { focus: this.focusOn(this.selectedTimes) } : {}) });
  }

  private focusOn(target: LoopTimes | null): LoopSessionState['focus'] {
    return { seq: this.state.focus.seq + 1, target: target && { start_time: target.start_time, end_time: target.end_time } };
  }

  /** Moves playback to the loop's start if it's outside the loop. */
  private keepInside({ start_time, end_time }: LoopDraft) {
    const time = this.controller.getTime();
    if (time < start_time || time > end_time) this.controller.seek(start_time);
  }

  private update(patch: Partial<LoopSessionState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
}

/** One LoopSession for the page's controller, and its state. `report` may change between renders. */
export function useLoopSession(controller: PlayerController, report?: LoopSessionReporter): [LoopSession, LoopSessionState] {
  // The session is made once, so it reports through a holder that follows `report`.
  const [reporter] = useState(() => ({ current: report }));
  useEffect(() => {
    reporter.current = report;
  });
  const [session] = useState(() => new LoopSession(controller, (event) => reporter.current?.(event)));
  const state = useSyncExternalStore(session.subscribe, session.getState);
  return [session, state];
}
