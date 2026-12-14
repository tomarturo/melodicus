import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Flex, Grid, Heading, Icon, IconButton, Input, Text, useDisclosure, useMediaQuery, type FlexProps } from '@chakra-ui/react';
import { Info, Pause, Play, SkipBack } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../../components/ConnectedButtonGroup';
import ActionBanner from '../../../components/ActionBanner';
import MorphButton from '../../../components/MorphButton';
import { loopColorVar } from '../../../theme/loopColors';
import type { ButtonSize } from '../../../theme/shape';
import { formatLoopRange } from '../../../utils/formatTime';
import type { Section } from '../../sections/types';
import ShareButton from '../../sharing/ShareButton';
import { SongArt, SongWash } from './SongArt';
import { NewLoopTile } from './LoopCards';
import SongDetails, { songFacts } from './SongDetails';
import SpeedControl from './SpeedControl';
import { splitTitle } from './songTitle';
import type { EditSession, LoopSession, LoopSessionState } from '../loopSession';
import type { PlayerController } from '../playerController';
import LoopBand from '../timeline/LoopBand';
import type { TimelineLoop } from '../timeline/LoopTimeline';
import { outerFirst } from '../timeline/timelineLogic';
import LoopCards from './LoopCards';

/** Below this window height, the page takes its compact sizes, so a phone never scrolls. */
const COMPACT_QUERY = '(max-height: 760px)';
/** Tablets and up: the cards become a grid, and the edit row's buttons stop stretching. */
const WIDE_QUERY = '(min-width: 48em)';
/** Room beside the centred playback controls for New loop's label (Chakra's lg). */
const ROOMY_QUERY = '(min-width: 62em)';

interface LoopPlayerPageProps {
  videoId: string;
  title: string | null;
  /** From the video lookup, for the song's details. */
  channel: string | null;
  description: string | null;
  duration: number;
  controller: PlayerController;
  session: LoopSession;
  state: LoopSessionState;
  sections: Section[];
  isPlaying: boolean;
  playbackRate: number;
  onPlaybackRateChange: (rate: number) => void;
  /** Loops from a share link that this song hasn't saved yet. */
  linkLoopCount: number;
  isSavingSong: boolean;
  onSaveSong: () => void;
  isSavingEdit: boolean;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDeleteFromEdit: () => void;
  onSelectLoop: (section: Section | null) => void;
}

/**
 * The loop player: the song (or, while editing, the loop's name and bounds),
 * the timeline band, the loop cards, and the playback controls, which stay
 * put in both modes so Play never moves. It fills the screen's height
 * without scrolling, down to a small phone.
 */
const LoopPlayerPage = ({
  videoId,
  title,
  channel,
  description,
  duration,
  controller,
  session,
  state,
  sections,
  isPlaying,
  playbackRate,
  onPlaybackRateChange,
  linkLoopCount,
  isSavingSong,
  onSaveSong,
  isSavingEdit,
  onSaveEdit,
  onCancelEdit,
  onDeleteFromEdit,
  onSelectLoop,
}: LoopPlayerPageProps) => {
  const [compact] = useMediaQuery(COMPACT_QUERY, { ssr: false });
  const [wide] = useMediaQuery(WIDE_QUERY, { ssr: false });
  const [roomy] = useMediaQuery(ROOMY_QUERY, { ssr: false });
  const buttonSize: ButtonSize = compact ? 'md' : 'lg';
  const { edit, selectedId } = state;

  // A loop's colour comes from its place in start-time order; a new loop takes the next one.
  const loops = useMemo<TimelineLoop[]>(
    () => outerFirst(sections).map((section, index) => ({ ...section, color: loopColorVar(index) })),
    [sections],
  );
  const draftColor = edit
    ? (loops.find((loop) => loop.id === edit.sectionId)?.color ?? loopColorVar(loops.length))
    : loopColorVar(0);

  // Space plays and pauses; in view mode, the arrow keys step through Full track and the loops.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [role="slider"], [role="scrollbar"], [role="dialog"], [role="menu"]')) return;
      if (event.key === ' ' && !target.closest('button, a')) {
        event.preventDefault();
        controller.togglePlay();
      } else if (!edit && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        const order = [null, ...loops];
        const index = order.findIndex((loop) => (loop?.id ?? null) === selectedId);
        const next = order[index + (event.key === 'ArrowRight' ? 1 : -1)];
        if (next === undefined) return;
        event.preventDefault();
        onSelectLoop(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controller, edit, loops, selectedId, onSelectLoop]);

  // The song view's header height, held while editing so nothing below shifts.
  const details = useDisclosure();
  const headerRef = useRef<HTMLDivElement>(null);
  const [viewHeaderHeight, setViewHeaderHeight] = useState<number | null>(null);
  useEffect(() => {
    const header = headerRef.current;
    if (!header || edit) return undefined;
    const observer = new ResizeObserver(() => setViewHeaderHeight(header.getBoundingClientRect().height));
    observer.observe(header);
    return () => observer.disconnect();
  }, [edit]);

  return (
    // Isolated, so the song's wash can sit behind everything else on the page.
    <Flex direction="column" flex="1" minH="360px" h="100%" overflow="hidden" bg="m3.surface" position="relative" isolation="isolate">
      {/* Down to the timeline: the padding above the header, the header, and the gap below it. */}
      <SongWash videoId={videoId} top="0" left="0" right="0" h={`${(viewHeaderHeight ?? 48) + (compact ? 18 : 22)}px`} zIndex={-1} />
      <SongDetails
        isOpen={details.isOpen}
        onClose={details.onClose}
        videoId={videoId}
        title={title ?? ''}
        channel={channel}
        description={description}
        duration={duration}
        loopCount={sections.length}
      />
      <Flex as="main" direction="column" gap={compact ? '10px' : '14px'} pt="2" pb="2" flex="1" minH="0">
        {/* The header keeps the song view's height in edit mode, so nothing below moves. */}
        <Flex
          ref={headerRef}
          px="4"
          // Room around the large cover on wider screens; the wash grows with it.
          py={wide ? (compact ? '2' : '4') : undefined}
          flex="none"
          align="center"
          gap={wide ? '5' : '3'}
          minH={`${headerMinHeight(compact)}px`}
          h={edit && viewHeaderHeight ? `${viewHeaderHeight}px` : undefined}
        >
          <SongArt videoId={videoId} size={artSize(wide, compact)} borderRadius={wide ? 'm3.medium' : 'm3.small'} />
          {edit ? (
            <EditHeader edit={edit} compact={compact} onRename={(name) => session.renameDraft(name)} />
          ) : (
            <Flex flex="1" minW="0" align="center" gap="4">
              {wide ? (
                <SongHero title={title ?? ''} facts={songFacts({ title: title ?? '', channel, duration, loopCount: sections.length })} compact={compact} />
              ) : (
                <SongTitle title={title ?? ''} compact={compact} />
              )}
              <HeaderActions videoId={videoId} sections={sections} onDetails={details.onOpen} alignSelf={wide ? 'start' : undefined} />
            </Flex>
          )}
        </Flex>
        {linkLoopCount > 0 && !edit && (
          <ActionBanner
            mx="4"
            // The wash ends where the gap below the header does, so without
            // this the banner would butt right up against its edge.
            mt={compact ? '8px' : '10px'}
            size={buttonSize}
            message={linkLoopCount === 1 ? 'A loop from a shared link' : `${linkLoopCount} loops from a shared link`}
            action={
              <Button variant="loud" size={buttonSize} px="5" fontSize="16px" isLoading={isSavingSong} loadingText="Saving" onClick={onSaveSong}>
                Save song
              </Button>
            }
          />
        )}
        <LoopBand
          controller={controller}
          session={session}
          state={state}
          loops={loops}
          draftColor={draftColor}
          duration={duration}
          buttonSize={buttonSize}
          wide={wide}
          isSaving={isSavingEdit}
          onSave={onSaveEdit}
          onCancel={onCancelEdit}
          onDelete={onDeleteFromEdit}
        />
        {!edit && (
          <LoopCards
            loops={loops}
            selectedId={selectedId}
            duration={duration}
            onSelect={onSelectLoop}
            onEdit={(section) => session.openEdit(section)}
            onNew={() => session.openEdit()}
            layout={wide ? 'grid' : 'row'}
          />
        )}
      </Flex>
      {/* Three columns, the outer two always equal, so the controls stay
          centred whatever sits beside them. */}
      <Grid
        as="footer"
        aria-label="Playback"
        flex="none"
        templateColumns="minmax(0, 1fr) auto minmax(0, 1fr)"
        alignItems="center"
        px="4"
        pt={compact ? '1.5' : '2.5'}
        pb={compact ? 'calc(8px + env(safe-area-inset-bottom))' : 'calc(14px + env(safe-area-inset-bottom))'}
      >
        <Flex gridColumn="2" align="center" gap={compact ? '2' : '3.5'}>
          <IconButton
            variant="pill"
            size={compact ? 'lg' : 'xl'}
            aria-label={edit || selectedId ? 'Back to loop start' : 'Back to start'}
            icon={<Icon as={SkipBack} weight="fill" boxSize="24px" />}
            onClick={() => controller.restartLoop()}
          />
          <MorphButton
            shape={isPlaying ? 'cookie9' : 'circle'}
            spin={isPlaying ? playbackRate : 0}
            tone="neutral"
            size={compact ? 'md' : 'lg'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            onClick={() => controller.togglePlay()}
          >
            <Icon as={isPlaying ? Pause : Play} weight="fill" boxSize={compact ? '34px' : '40px'} />
          </MorphButton>
          <SpeedControl rate={playbackRate} size={buttonSize} onChange={onPlaybackRateChange} />
        </Flex>
        {/* Wide, the loops are a grid that scrolls, so New loop lives here,
            always in view, set apart from the playback controls by more than
            their own gap. Labelled where there's room for it beside them, a
            plus on narrower tablets. Not while editing a loop. */}
        {wide && !edit && (
          <Flex gridColumn="3" pl={compact ? '8' : '10'}>
            <NewLoopTile labelled={roomy} size={compact ? 'lg' : 'xl'} onNew={() => session.openEdit()} />
          </Flex>
        )}
      </Grid>
    </Flex>
  );
};

/** The header's small line under the song's name: the artist. */
const HEADER_SUBLINE = { fontSize: '13px', lineHeight: '18px', fontWeight: '500', color: 'm3.onSurfaceVariant', mt: '1px' } as const;
/** The header's title line: the song's name, or the loop's name in edit mode. */
const titleType = (compact: boolean) =>
  ({ fontSize: compact ? '20px' : '22px', lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.02em' }) as const;
const titleLineHeight = (compact: boolean) => (compact ? 20 : 22) * 1.2;
/** One title line and the small line under it, in either view. */
const headerMinHeight = (compact: boolean) => 18 + 1 + titleLineHeight(compact);

/** The song's picture in the header: a small square on phones, the song's cover on wider screens. */
const artSize = (wide: boolean, compact: boolean) => (wide ? (compact ? 88 : 128) : compact ? 44 : 48);

/**
 * Tablets and desktop: the song as a proper header beside its cover, its
 * name large, the artist under it, then the facts from Song details.
 */
const SongHero = ({ title, facts, compact }: { title: string; facts: string; compact: boolean }) => {
  const { song, artist } = splitTitle(title);
  return (
    <Box flex="1" minW="0">
      <Heading as="h1" fontSize={compact ? '26px' : '32px'} lineHeight="1.15" fontWeight="650" letterSpacing="-0.025em" noOfLines={2}>
        {song}
      </Heading>
      {artist && (
        <Text fontSize={compact ? '16px' : '18px'} lineHeight="1.3" fontWeight="500" color="m3.onSurface" mt="1" noOfLines={1}>
          {artist}
        </Text>
      )}
      <Text fontSize="14px" color="m3.onSurfaceVariant" mt={compact ? '1' : '2'} noOfLines={1} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {facts}
      </Text>
    </Box>
  );
};

/** The song's name, with its artist in a quiet line under it. */
const SongTitle = ({ title, compact }: { title: string; compact: boolean }) => {
  const { song, artist } = splitTitle(title);
  return (
    <Box flex="1" minW="0">
      <Heading as="h1" {...titleType(compact)} noOfLines={2}>
        {song}
      </Heading>
      {artist && (
        <Text {...HEADER_SUBLINE} noOfLines={1}>
          {artist}
        </Text>
      )}
    </Box>
  );
};

interface EditHeaderProps {
  edit: EditSession;
  compact: boolean;
  onRename: (name: string) => void;
}

/** The loop's name, centred beside the art, and its range at the end, where the song view has Share. */
const EditHeader = ({ edit, compact, onRename }: EditHeaderProps) => (
  <Flex flex="1" minW="0" align="center" justify="space-between" gap="4">
    {/* As wide as a long name needs, not the whole of a desktop window. */}
    <Box flex="1" minW="0" maxW="720px">
      <LoopNameInput edit={edit} compact={compact} onRename={onRename} />
    </Box>
    <Text
      data-testid="loop-range"
      flex="none"
      fontSize="15px"
      fontWeight="500"
      color="m3.onSurfaceVariant"
      sx={{ fontVariantNumeric: 'tabular-nums' }}
    >
      {formatLoopRange(edit.draft.start_time, edit.draft.end_time)}
    </Text>
  </Flex>
);

const LoopNameInput = ({ edit, compact, onRename }: EditHeaderProps) => (
  <Input
    aria-label="Loop name"
    placeholder={edit.sectionId === null ? 'Name the new loop' : 'Unnamed'}
    value={edit.draft.name}
    maxLength={40}
    autoComplete="off"
    variant="unstyled"
    {...titleType(compact)}
    // The song title's line height exactly, its dashed underline included.
    h={`${titleLineHeight(compact)}px`}
    py="0"
    borderRadius="0"
    borderBottom="1.5px dashed"
    borderColor="m3.outlineVariant"
    _focusVisible={{ borderBottomStyle: 'solid', borderColor: 'm3.primary' }}
    _placeholder={{ color: 'm3.onSurfaceVariant' }}
    onChange={(event) => onRename(event.target.value)}
    onKeyDown={(event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        event.currentTarget.blur();
      }
    }}
  />
);

/**
 * The song's actions in the header, as a connected pair over its colour wash:
 * Details (the song's thumbnail and what we know about it), then Share.
 */
const HeaderActions = ({ videoId, sections, onDetails, ...rest }: { videoId: string; sections: Section[]; onDetails: () => void } & FlexProps) => (
  <ConnectedButtonGroup size="md" variant="glass" role="group" aria-label="Song" flexShrink={0} holdWidth={2} {...rest}>
    <IconButton aria-label="Song details" icon={<Icon as={Info} boxSize="20px" />} onClick={onDetails} />
    <ShareButton videoId={videoId} savedSections={sections} />
  </ConnectedButtonGroup>
);

export default LoopPlayerPage;
