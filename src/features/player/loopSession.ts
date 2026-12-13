import { useState, useSyncExternalStore } from 'react';
import type { NewSection, Section } from '../sections/types';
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
export class LoopSession {
  private state: LoopSessionState = { selectedId: null, edit: null };
  private listeners = new Set<Listener>();

  constructor(private readonly controller: PlayerController) {}

  // Arrow functions so they can be passed to useSyncExternalStore unbound.
  getState = (): LoopSessionState => this.state;
  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Selects a saved loop and plays it from its start. */
  select(section: Section) {
    if (this.state.edit) return;
    this.update({ selectedId: section.id });
    this.controller.jumpToLoop(section.start_time, section.end_time, section.id);
  }

  /** Back to the whole song, without moving playback. */
  selectFullTrack() {
    if (this.state.edit) return;
    this.update({ selectedId: null });
    this.controller.clearLoop();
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
    this.update({
      selectedId: section ? section.id : returnToId,
      edit: { sectionId: section?.id ?? null, draft, original: draft, returnToId },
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
   * Leaves edit mode without saving. A saved loop goes back to its saved
   * bounds and stays selected; a new loop returns to what was selected before.
   * Returns the session, for Undo (see reopenEdit).
   */
  cancelEdit(sections: Section[]): EditSession | null {
    const { edit } = this.state;
    if (!edit) return null;
    const back = sections.find((section) => section.id === (edit.sectionId ?? edit.returnToId)) ?? null;
    this.update({ edit: null, selectedId: back?.id ?? null });
    if (back) this.controller.resetLoop(back.start_time, back.end_time, back.id);
    else this.controller.clearLoop();
    return edit;
  }

  /** Undo after a Cancel: back into edit mode with the draft as it was. */
  reopenEdit(session: EditSession) {
    if (this.state.edit) return;
    this.update({ edit: session, selectedId: session.sectionId ?? session.returnToId });
    this.controller.jumpToLoop(session.draft.start_time, session.draft.end_time, session.sectionId);
  }

  /** After the page has saved the draft: leaves edit mode with the saved loop selected, still playing. */
  finishEdit(saved: Section) {
    this.update({ edit: null, selectedId: saved.id });
    this.controller.resetLoop(saved.start_time, saved.end_time, saved.id);
  }

  /**
   * Keeps the selection pointing at a loop that exists, when the saved loops
   * change: a selected loop that's gone (deleted, or replaced when a share
   * link's loops are saved) falls back to Full track.
   */
  syncSections(sections: Section[]) {
    const { selectedId, edit } = this.state;
    if (edit || selectedId === null) return;
    if (!sections.some((section) => section.id === selectedId)) this.selectFullTrack();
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

/** One LoopSession for the page's controller, and its state. */
export function useLoopSession(controller: PlayerController): [LoopSession, LoopSessionState] {
  const [session] = useState(() => new LoopSession(controller));
  const state = useSyncExternalStore(session.subscribe, session.getState);
  return [session, state];
}
