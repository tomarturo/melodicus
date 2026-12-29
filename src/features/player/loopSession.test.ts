import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Section } from '../sections/types';
import { draftToSection, isDraftChanged, LoopSession, type LoopSessionEvent } from './loopSession';
import { PlayerController } from './playerController';

/** Just enough of YT.Player for the controller, with a settable clock. */
const fakePlayer = (duration = 200) => {
  const player = {
    time: 0,
    getCurrentTime: vi.fn(() => player.time),
    getDuration: vi.fn(() => duration),
    seekTo: vi.fn((time: number) => {
      player.time = time;
    }),
    playVideo: vi.fn(),
    pauseVideo: vi.fn(),
    mute: vi.fn(),
    unMute: vi.fn(),
    setPlaybackRate: vi.fn(),
  };
  return player;
};

const solo: Section = { id: 'solo', name: 'Guitar solo', start_time: 128, end_time: 164 };
const part1: Section = { id: 'p1', name: 'Solo pt 1', start_time: 128, end_time: 140 };
const sections = [solo, part1];

let controller: PlayerController;
let session: LoopSession;
let player: ReturnType<typeof fakePlayer>;
beforeEach(() => {
  vi.useFakeTimers();
  controller = new PlayerController();
  player = fakePlayer();
  controller.attach(player as unknown as YT.Player);
  session = new LoopSession(controller);
});
afterEach(() => {
  controller.destroy();
  vi.useRealTimers();
});

/** Moves the playhead as if the song had played there. */
const playTo = (time: number) => {
  player.time = time;
  controller.tick();
};

describe('LoopSession selection', () => {
  it('starts on Full track', () => {
    expect(session.getState()).toMatchObject({ selectedId: null, edit: null });
    expect(controller.getState().loop).toEqual({ start: 0, end: 200 });
  });

  it('selecting a loop plays it from its start', () => {
    playTo(30);
    session.select(solo);
    expect(session.getState().selectedId).toBe('solo');
    expect(controller.getState()).toMatchObject({ loop: { start: 128, end: 164 }, loopOrigin: 'solo' });
    expect(controller.getTime()).toBe(128);
  });

  it('Full track plays the whole song without moving playback', () => {
    session.select(solo);
    playTo(150);
    session.selectFullTrack();
    expect(session.getState().selectedId).toBeNull();
    expect(controller.getState()).toMatchObject({ loop: { start: 0, end: 200 }, hasCustomLoop: false });
    expect(controller.getTime()).toBe(150);
  });

  it('tells subscribers about changes', () => {
    const listener = vi.fn();
    const unsubscribe = session.subscribe(listener);
    session.select(solo);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    session.selectFullTrack();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('falls back to Full track when the selected loop is deleted', () => {
    session.select(part1);
    session.syncSections([solo]);
    expect(session.getState().selectedId).toBeNull();
    expect(controller.getState().hasCustomLoop).toBe(false);
  });

  it('keeps the selection when the selected loop still exists', () => {
    session.select(part1);
    session.syncSections(sections);
    expect(session.getState().selectedId).toBe('p1');
  });

  it('ignores selection changes while editing', () => {
    session.openEdit(solo);
    session.select(part1);
    session.selectFullTrack();
    expect(session.getState().selectedId).toBe('solo');
    expect(controller.getState().loop).toEqual({ start: 128, end: 164 });
  });
});

describe('LoopSession editing a saved loop', () => {
  it('keeps playing when the loop being edited is the one playing', () => {
    session.select(solo);
    playTo(150);
    session.openEdit(solo);
    expect(session.getState().edit).toMatchObject({
      sectionId: 'solo',
      draft: { name: 'Guitar solo', start_time: 128, end_time: 164 },
    });
    expect(controller.getTime()).toBe(150);
  });

  it('starts the loop when playback is elsewhere', () => {
    playTo(20);
    session.openEdit(part1);
    expect(session.getState().selectedId).toBe('p1');
    expect(controller.getState()).toMatchObject({ loop: { start: 128, end: 140 }, loopOrigin: 'p1' });
    expect(controller.getTime()).toBe(128);
  });

  it('mutes while a handle moves, and plays the new bounds', () => {
    session.openEdit(solo);
    session.moveDraft({ start_time: 130, end_time: 164 });
    session.moveDraft({ start_time: 131.5, end_time: 164 });
    expect(player.mute).toHaveBeenCalledTimes(1);
    expect(controller.getState().loop).toEqual({ start: 131.5, end: 164 });
    expect(session.getState().edit?.draft).toMatchObject({ start_time: 131.5, end_time: 164 });
    session.endMove();
    expect(player.unMute).toHaveBeenCalledTimes(1);
  });

  it('jumps into the loop when a move leaves playback outside it', () => {
    session.openEdit(solo);
    playTo(129);
    session.moveDraft({ start_time: 135, end_time: 164 });
    session.endMove();
    expect(controller.getTime()).toBe(135);
  });

  it('leaves playback alone when it is still inside after a move', () => {
    session.openEdit(solo);
    playTo(150);
    session.moveDraft({ start_time: 135, end_time: 164 });
    session.endMove();
    expect(controller.getTime()).toBe(150);
  });

  it('knows whether anything changed', () => {
    session.openEdit(solo);
    expect(isDraftChanged(session.getState().edit!)).toBe(false);
    session.renameDraft('Guitar solo  ');
    expect(isDraftChanged(session.getState().edit!)).toBe(false);
    session.renameDraft('Solo');
    expect(isDraftChanged(session.getState().edit!)).toBe(true);
    session.renameDraft('Guitar solo');
    session.moveDraft({ start_time: 128, end_time: 165 });
    expect(isDraftChanged(session.getState().edit!)).toBe(true);
  });

  it('Cancel puts the saved bounds back and keeps the loop selected', () => {
    session.openEdit(solo);
    session.moveDraft({ start_time: 140, end_time: 170 });
    session.endMove();
    const cancelled = session.cancelEdit(sections);
    expect(cancelled?.draft).toMatchObject({ start_time: 140, end_time: 170 });
    expect(session.getState()).toMatchObject({ selectedId: 'solo', edit: null });
    expect(controller.getState()).toMatchObject({ loop: { start: 128, end: 164 }, loopOrigin: 'solo' });
  });

  it('Undo after Cancel goes back to the draft as it was', () => {
    session.openEdit(solo);
    session.moveDraft({ start_time: 140, end_time: 170 });
    session.renameDraft('Solo');
    const cancelled = session.cancelEdit(sections)!;
    session.reopenEdit(cancelled);
    expect(session.getState().edit).toEqual(cancelled);
    expect(session.getState().selectedId).toBe('solo');
    expect(controller.getState().loop).toEqual({ start: 140, end: 170 });
    expect(isDraftChanged(session.getState().edit!)).toBe(true);
  });

  it('saving leaves edit mode with the saved loop selected', () => {
    session.openEdit(solo);
    playTo(150);
    session.finishEdit({ ...solo, end_time: 170 });
    expect(session.getState()).toMatchObject({ selectedId: 'solo', edit: null });
    expect(controller.getState()).toMatchObject({ loop: { start: 128, end: 170 }, loopOrigin: 'solo' });
    expect(controller.getTime()).toBe(150);
  });

  it('does not open a second edit over the first', () => {
    session.openEdit(solo);
    session.openEdit(part1);
    expect(session.getState().edit?.sectionId).toBe('solo');
  });
});

describe('LoopSession new loop', () => {
  it('starts at the playhead and plays from there', () => {
    session.select(part1);
    playTo(42.37);
    session.openEdit();
    expect(session.getState().edit).toEqual({
      sectionId: null,
      draft: { name: '', start_time: 42.4, end_time: 50.4 },
      original: { name: '', start_time: 42.4, end_time: 50.4 },
      returnToId: 'p1',
    });
    expect(controller.getState()).toMatchObject({ loop: { start: 42.4, end: 50.4 }, loopOrigin: null });
    expect(controller.getTime()).toBe(42.4);
  });

  it('uses the closing seconds near the end of the song', () => {
    playTo(197);
    session.openEdit();
    expect(session.getState().edit?.draft).toMatchObject({ start_time: 192, end_time: 200 });
  });

  it('waits for the song’s length', () => {
    const early = new LoopSession(new PlayerController());
    early.openEdit();
    expect(early.getState().edit).toBeNull();
  });

  it('Cancel returns to what was selected before', () => {
    session.select(part1);
    playTo(60);
    session.openEdit();
    session.cancelEdit(sections);
    expect(session.getState()).toMatchObject({ selectedId: 'p1', edit: null });
    expect(controller.getState()).toMatchObject({ loop: { start: 128, end: 140 }, loopOrigin: 'p1' });
  });

  it('Cancel returns to Full track when nothing was selected, or the selection is gone', () => {
    playTo(60);
    session.openEdit();
    session.cancelEdit(sections);
    expect(session.getState()).toMatchObject({ selectedId: null, edit: null });
    expect(controller.getState().hasCustomLoop).toBe(false);

    session.select(part1);
    session.openEdit();
    session.cancelEdit([solo]);
    expect(session.getState().selectedId).toBeNull();
  });

  it('saving selects the new loop', () => {
    playTo(60);
    session.openEdit();
    session.renameDraft('  Bridge ');
    const stored = draftToSection(session.getState().edit!.draft);
    expect(stored).toEqual({ name: 'Bridge', start_time: 60, end_time: 68 });
    session.finishEdit({ id: 'new', ...stored });
    expect(session.getState()).toMatchObject({ selectedId: 'new', edit: null });
    expect(controller.getState().loopOrigin).toBe('new');
  });

  it('stores an empty name as no name', () => {
    expect(draftToSection({ name: '   ', start_time: 1, end_time: 2 }).name).toBeNull();
  });
});

describe('LoopSession timeline taps and focus', () => {
  it('a tap on a loop that isn’t selected selects it', () => {
    session.tapTimeline(130, part1);
    expect(session.getState().selectedId).toBe('p1');
    expect(controller.getTime()).toBe(128);
  });

  it('a tap inside the selected loop seeks there', () => {
    session.select(solo);
    session.tapTimeline(150, solo);
    expect(session.getState().selectedId).toBe('solo');
    expect(controller.getTime()).toBe(150);
  });

  it('a tap outside the selected loop goes back to Full track, without zooming out', () => {
    session.select(solo);
    const { seq } = session.getState().focus;
    session.tapTimeline(30, null);
    expect(session.getState()).toMatchObject({ selectedId: null, focus: { seq } });
    expect(controller.getTime()).toBe(30);
    expect(controller.getState().hasCustomLoop).toBe(false);
  });

  it('a tap while editing seeks, but only inside the draft', () => {
    session.openEdit(part1);
    session.tapTimeline(135, solo);
    expect(controller.getTime()).toBe(135);
    session.tapTimeline(20, null);
    expect(controller.getTime()).toBe(128);
    expect(session.getState().edit?.sectionId).toBe('p1');
  });

  it('asks the timeline to show what’s selected or edited', () => {
    session.select(solo);
    expect(session.getState().focus).toEqual({ seq: 1, target: { start_time: 128, end_time: 164 } });
    session.selectFullTrack();
    expect(session.getState().focus).toEqual({ seq: 2, target: null });
    playTo(60);
    session.openEdit();
    expect(session.getState().focus).toEqual({ seq: 3, target: { start_time: 60, end_time: 68 } });
    session.finishEdit({ id: 'new', name: null, start_time: 60, end_time: 69 });
    expect(session.getState().focus).toEqual({ seq: 4, target: { start_time: 60, end_time: 69 } });
  });

  it('finds a share link’s loop again by its bounds once the song is saved', () => {
    const fromLink: Section = { id: 'from-link-0', name: 'Hook', start_time: 62, end_time: 74 };
    session.select(fromLink);
    session.syncSections([solo, { ...fromLink, id: 'saved-7' }]);
    expect(session.getState().selectedId).toBe('saved-7');
    expect(controller.getState()).toMatchObject({ loopOrigin: 'saved-7', loop: { start: 62, end: 74 } });
  });
});

describe('LoopSession reports', () => {
  let events: LoopSessionEvent[];
  beforeEach(() => {
    events = [];
    session = new LoopSession(controller, (event) => events.push(event));
  });

  it('where each selection came from', () => {
    session.select(solo);
    session.tapTimeline(130, part1);
    session.tapTimeline(135, part1); // A seek inside the selected loop, not a selection.
    session.selectFullTrack();
    expect(events).toEqual([
      { type: 'select', source: 'card' },
      { type: 'select', source: 'timeline' },
    ]);
  });

  it('opening a saved loop and a new one', () => {
    session.openEdit(solo);
    session.cancelEdit(sections);
    playTo(60);
    session.openEdit();
    expect(events.filter((event) => event.type === 'edit_open')).toEqual([
      { type: 'edit_open', isNew: false },
      { type: 'edit_open', isNew: true },
    ]);
  });

  it('Cancel, whether anything changed, and Undo', () => {
    session.openEdit(solo);
    session.cancelEdit(sections);
    session.openEdit(solo);
    session.moveDraft({ start_time: 130, end_time: 164 });
    const cancelled = session.cancelEdit(sections)!;
    session.reopenEdit(cancelled);
    expect(events.filter((event) => event.type !== 'edit_open')).toEqual([
      { type: 'edit_cancel', changed: false },
      { type: 'edit_cancel', changed: true },
      { type: 'edit_cancel_undo' },
    ]);
  });

  it('nothing for leaving edit mode without a Cancel, or for saving', () => {
    session.openEdit(solo);
    session.closeEdit(sections);
    session.openEdit(solo);
    session.finishEdit(solo);
    expect(events.map((event) => event.type)).toEqual(['edit_open', 'edit_open']);
  });
});

describe('LoopSession dragging the playhead', () => {
  it('on Full track, scrubs anywhere in the song, muted, and seeks exactly on release', () => {
    session.scrubTo(50);
    expect(controller.getTime()).toBe(50);
    expect(player.mute).toHaveBeenCalled();
    expect(player.seekTo).toHaveBeenLastCalledWith(50, false);
    session.scrubTo(-10);
    expect(controller.getTime()).toBe(0);
    session.scrubTo(500);
    expect(controller.getTime()).toBe(200);
    session.endScrub();
    expect(player.seekTo).toHaveBeenLastCalledWith(200, true);
    expect(player.unMute).toHaveBeenCalled();
  });

  it('asks the video to catch up at most every 80ms while dragging', () => {
    session.scrubTo(10);
    session.scrubTo(11);
    session.scrubTo(12);
    expect(player.seekTo).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(80);
    session.scrubTo(13);
    expect(player.seekTo).toHaveBeenCalledTimes(2);
    expect(controller.getTime()).toBe(13);
  });

  it('while held, playback neither moves the playhead nor wraps it', () => {
    session.select(part1);
    player.seekTo.mockClear();
    session.scrubTo(135);
    player.time = 141;
    controller.tick();
    expect(controller.getTime()).toBe(135);
    expect(player.seekTo).not.toHaveBeenCalledWith(128, true);
    session.endScrub();
    expect(controller.getTime()).toBe(135);
  });

  it('keeps to the selected loop, which stays selected', () => {
    session.select(solo);
    session.scrubTo(100);
    expect(controller.getTime()).toBe(128);
    session.scrubTo(170);
    expect(controller.getTime()).toBeCloseTo(163.95);
    session.endScrub();
    expect(session.getState().selectedId).toBe('solo');
    expect(controller.getState().loop).toEqual({ start: 128, end: 164 });
  });

  it('while editing, keeps to the draft', () => {
    session.openEdit(part1);
    session.scrubTo(150);
    expect(controller.getTime()).toBeCloseTo(139.95);
    expect(session.scrubRange()).toEqual({ min: 128, max: 139.95 });
  });
});
