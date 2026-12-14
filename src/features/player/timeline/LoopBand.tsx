import { useEffect } from 'react';
import { Flex } from '@chakra-ui/react';
import type { ButtonSize } from '../../../theme/shape';
import type { LoopSession, LoopSessionState } from '../loopSession';
import type { PlayerController } from '../playerController';
import LoopEditActions from './LoopEditActions';
import LoopTimeline, { type TimelineLoop } from './LoopTimeline';
import TimelineOverview from './TimelineOverview';
import { useTimelineView } from './useTimelineView';

interface LoopBandProps {
  controller: PlayerController;
  session: LoopSession;
  state: LoopSessionState;
  /** The saved loops in start-time order, coloured. */
  loops: TimelineLoop[];
  /** The colour of the loop being edited. */
  draftColor: string;
  duration: number;
  /** The edit row's buttons. */
  buttonSize: ButtonSize;
  /** Tablets and up, for the edit row's layout. */
  wide: boolean;
  isSaving: boolean;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
}

/**
 * The full-width tonal band: the timeline, which takes the height the page
 * leaves it, its overview and zoom, and, while a loop is edited, the edit
 * row. It zooms to whatever the loop session asks it to show
 * (LoopSessionState.focus).
 */
const LoopBand = ({
  controller,
  session,
  state,
  loops,
  draftColor,
  duration,
  buttonSize,
  wide,
  isSaving,
  onSave,
  onCancel,
  onDelete,
}: LoopBandProps) => {
  const view = useTimelineView(controller, duration);
  const { edit, selectedId, focus } = state;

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
    <Flex
      as="section"
      aria-label="Timeline"
      direction="column"
      gap="6px"
      borderBottom="1px solid"
      borderColor="hairline"
      pt="1"
      pb="3"
      flex={wide ? 'none' : '1 1 auto'}
      minH="0"
      // Wider, the timeline and the cards below it are centred between the
      // header and the playback bar; editing, with no cards, the timeline alone.
      mt={wide ? 'auto' : undefined}
      mb={wide && edit ? 'auto' : undefined}
    >
      <Flex {...(wide ? { h: 'clamp(220px, 32vh, 340px)', flex: 'none' } : { flex: '1 1 190px', minH: '96px' })} direction="column">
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
        <LoopEditActions
          canDelete={edit.sectionId !== null}
          isSaving={isSaving}
          size={buttonSize}
          wide={wide}
          onDelete={onDelete}
          onCancel={onCancel}
          onSave={onSave}
        />
      )}
    </Flex>
  );
};

export default LoopBand;
