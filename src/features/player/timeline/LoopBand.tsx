import { useEffect, useMemo } from 'react';
import { Flex } from '@chakra-ui/react';
import { loopColorVar } from '../../../theme/loopColors';
import type { Section } from '../../sections/types';
import type { LoopSession, LoopSessionState } from '../loopSession';
import type { PlayerController } from '../playerController';
import LoopEditBar from './LoopEditBar';
import LoopTimeline, { type TimelineLoop } from './LoopTimeline';
import TimelineOverview from './TimelineOverview';
import { orderedLoops } from './timelineLogic';
import { useTimelineView } from './useTimelineView';

interface LoopBandProps {
  controller: PlayerController;
  session: LoopSession;
  state: LoopSessionState;
  sections: Section[];
  duration: number;
  /** The timeline's height, ruler and time bubbles included. */
  timelineHeight?: string;
  isSaving: boolean;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

/**
 * The tonal band across the page: the timeline, its overview and zoom, and,
 * while a loop is edited, the edit row. It zooms to whatever the loop session
 * asks it to show (see LoopSessionState.focus).
 */
const LoopBand = ({
  controller,
  session,
  state,
  sections,
  duration,
  timelineHeight = '190px',
  isSaving,
  onSave,
  onCancel,
  onDelete,
}: LoopBandProps) => {
  const view = useTimelineView(controller, duration);
  const { edit, selectedId, focus } = state;

  // Each loop's colour comes from its place in start-time order.
  const loops = useMemo<TimelineLoop[]>(
    () => orderedLoops(sections).map((section, index) => ({ ...section, color: loopColorVar(index) })),
    [sections],
  );
  const draftColor = edit
    ? (loops.find((loop) => loop.id === edit.sectionId)?.color ?? loopColorVar(loops.length))
    : loopColorVar(0);

  const { focus: showInView } = view;
  useEffect(() => {
    showInView(focus.target);
  }, [focus, showInView]);

  // Escape leaves edit mode, as Cancel.
  useEffect(() => {
    if (!edit) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [edit, onCancel]);

  return (
    <Flex direction="column" gap="6px" bg="m3.surfaceContainer" pt="1" pb="3" flexShrink={0}>
      <Flex h={timelineHeight} direction="column">
        <LoopTimeline
          view={view}
          controller={controller}
          session={session}
          loops={loops}
          selectedId={selectedId}
          edit={edit}
          draftColor={draftColor}
        />
      </Flex>
      <TimelineOverview view={view} loops={loops} selectedId={selectedId} edit={edit} draftColor={draftColor} />
      {edit && (
        <LoopEditBar
          edit={edit}
          isSaving={isSaving}
          onRename={(name) => session.renameDraft(name)}
          onDelete={onDelete}
          onCancel={onCancel}
          onSave={onSave}
        />
      )}
    </Flex>
  );
};

export default LoopBand;
