import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Flex, Heading, Icon, IconButton, Input, Text, useDisclosure, useMediaQuery, type FlexProps } from '@chakra-ui/react';
import { Info, Pause, Play, SkipBack } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../../components/ConnectedButtonGroup';
import ActionBanner from '../../../components/ActionBanner';
import MorphButton from '../../../components/MorphButton';
import { loopInk } from '../../../theme/loopColors';
import { loopFamilies } from '../loopFamilies';
import { SPRING_DURATION, SPRING_EASING } from '../../../theme/motion';
import type { ButtonSize } from '../../../theme/shape';
import { formatLoopRange } from '../../../utils/formatTime';
import type { Section } from '../../sections/types';
import ShareButton from '../../sharing/ShareButton';
import NameLoopSheet from './NameLoopSheet';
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
  /** The selected loop let go of, from its card: the whole song, the timeline left where it is. */
  onDeselectLoop: () => void;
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
  onDeselectLoop,
}: LoopPlayerPageProps) => {
  const [compact] = useMediaQuery(COMPACT_QUERY, { ssr: false });
  const [wide] = useMediaQuery(WIDE_QUERY, { ssr: false });
  const buttonSize: ButtonSize = compact ? 'md' : 'lg';
  const { edit, selectedId } = state;

  // Loops are coloured by family (loopFamilies), worked out again whenever
  // the saved loops change.
  const loops = useMemo<TimelineLoop[]>(() => {
    const ordered = outerFirst(sections);
    const families = loopFamilies(ordered);
    return ordered.map((section) => {
      const family = families.get(section.id)!;
      return { ...section, family, color: loopInk(family.hue) };
    });
  }, [sections]);
  // The loop being edited takes the family it would join where it is now, so
  // its colour shows which loop it's inside. The others keep their saved
  // families, so they don't change colour under a drag.
  const draftStart = edit?.draft.start_time;
  const draftEnd = edit?.draft.end_time;
  const draftHue = useMemo(() => {
    if (draftStart === undefined || draftEnd === undefined) return loops[0]?.family.hue ?? 0;
    const others = loops.filter((loop) => loop.id !== edit?.sectionId);
    return loopFamilies([...others, { id: '\u0000draft', start_time: draftStart, end_time: draftEnd }]).get('\u0000draft')!.hue;
  }, [loops, edit?.sectionId, draftStart, draftEnd]);
  const draftColor = loopInk(draftHue);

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

  const details = useDisclosure();
  // A new loop starts with its name, in a sheet of quick-add words.
  const naming = useDisclosure();
  const startNewLoop = () => {
    session.openEdit();
    naming.onOpen();
  };
  // The song header's height, which the wash behind it follows as it shrinks and grows.
  const headerRef = useRef<HTMLDivElement>(null);
  const [headerHeight, setHeaderHeight] = useState<number | null>(null);
  // Wider, the song view's header height: editing, the slim header and the
  // loop's row together keep it, so the timeline below stays put.
  const topRef = useRef<HTMLDivElement>(null);
  const [viewTopHeight, setViewTopHeight] = useState<number | null>(null);
  // The timeline and cards' height in the song view, which editing keeps on wider screens.
  const workRef = useRef<HTMLDivElement>(null);
  const [viewWorkHeight, setViewWorkHeight] = useState<number | null>(null);
  useEffect(() => {
    const work = workRef.current;
    if (!work || edit || !wide) return undefined;
    const observer = new ResizeObserver(() => setViewWorkHeight(work.getBoundingClientRect().height));
    observer.observe(work);
    return () => observer.disconnect();
  }, [edit, wide]);
  useEffect(() => {
    const header = headerRef.current;
    if (!header) return undefined;
    const observer = new ResizeObserver(() => setHeaderHeight(header.getBoundingClientRect().height));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const top = topRef.current;
    if (!top || edit || !wide) return undefined;
    const observer = new ResizeObserver(() => setViewTopHeight(top.getBoundingClientRect().height));
    observer.observe(top);
    return () => observer.disconnect();
  }, [edit, wide]);

  return (
    // Isolated, so the song's wash can sit behind everything else on the page.
    <Flex direction="column" flex="1" minH="360px" h="100%" overflow="hidden" bg="m3.surface" position="relative" isolation="isolate">
      {/* Down to the timeline: the padding above the header, the header, and the gap below it. */}
      <SongWash videoId={videoId} top="0" left="0" right="0" h={`${(headerHeight ?? 48) + (compact ? 18 : 22)}px`} zIndex={-1} />
      <NameLoopSheet
        isOpen={naming.isOpen && Boolean(edit)}
        name={edit?.draft.name ?? ''}
        onName={(name) => session.renameDraft(name)}
        onDone={naming.onClose}
        onSkip={() => {
          session.renameDraft('');
          naming.onClose();
        }}
      />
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
        {/* The song header, and while a loop is edited, the loop's own row under
            it. Editing, the song header shrinks to a slim bar, so the song stays
            in sight; wider, the two keep the song view's height between them,
            the loop's row at the bottom, by the timeline. */}
        <Flex
          ref={topRef}
          direction="column"
          justify="space-between"
          flex="none"
          gap={compact ? '10px' : '14px'}
          minH={wide && edit && viewTopHeight ? `${viewTopHeight}px` : undefined}
        >
          <Flex
            ref={headerRef}
            px="4"
            // Room around the large cover on wider screens; the wash grows with it.
            py={wide ? (edit ? '1' : compact ? '2' : '4') : undefined}
            flex="none"
            align="center"
            gap={wide && !edit ? '5' : '3'}
            minH={edit ? undefined : `${headerMinHeight(compact)}px`}
          >
            <SongArt
              videoId={videoId}
              size={artSize(wide, compact, Boolean(edit))}
              borderRadius={wide && !edit ? 'm3.medium' : 'm3.small'}
              transition={`width ${SPRING_DURATION} ${SPRING_EASING}, height ${SPRING_DURATION} ${SPRING_EASING}`}
              sx={{ '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}
            />
            {edit ? (
              <SongLine title={title ?? ''} wide={wide} />
            ) : (
              <Flex flex="1" minW="0" align="center" gap="4">
                {wide ? (
                  <SongHero title={title ?? ''} facts={songFacts({ title: title ?? '', channel, duration, loopCount: sections.length })} compact={compact} />
                ) : (
                  <SongTitle title={title ?? ''} compact={compact} />
                )}
                <HeaderActions videoId={videoId} sections={sections} onDetails={details.onOpen} size={wide ? 'lg' : 'md'} />
              </Flex>
            )}
          </Flex>
          {edit && <LoopRow edit={edit} color={draftColor} compact={compact} wide={wide} onRename={(name) => session.renameDraft(name)} />}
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
        {/* Wider, the timeline and the cards are one block, centred between the
            header and the playback bar. Editing, it keeps the height it had with
            the cards, so the timeline stays put. On a phone the block is no box
            at all: its children sit in the column directly. */}
        <Flex
          ref={workRef}
          display={wide ? 'flex' : 'contents'}
          direction="column"
          gap={compact ? '10px' : '14px'}
          flex="0 1 auto"
          minH="0"
          my="auto"
          h={wide && edit && viewWorkHeight ? `${viewWorkHeight}px` : undefined}
        >
          <LoopBand
            controller={controller}
            session={session}
            state={state}
            loops={loops}
            draftHue={draftHue}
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
              onDeselect={onDeselectLoop}
              onEdit={(section) => session.openEdit(section)}
              onNew={startNewLoop}
              layout={wide ? 'grid' : 'row'}
            />
          )}
        </Flex>
      </Flex>
      {/* The whole row centred, New loop included, with as much room on
          either side of it. */}
      <Flex
        as="footer"
        aria-label="Playback"
        flex="none"
        align="center"
        justify="center"
        px="4"
        pt={compact ? '1.5' : '2.5'}
        // On a phone, a little more room under the buttons than on a tablet.
        pb={`calc(${wide ? (compact ? 8 : 14) : compact ? 14 : 18}px + env(safe-area-inset-bottom))`}
      >
        <Flex align="center" gap={compact ? '2' : '3.5'}>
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
            their own gap. Not while editing a loop. */}
        {wide && !edit && (
          <NewLoopTile labelled size={compact ? 'lg' : 'xl'} ml={compact ? '8' : '10'} flexShrink={0} onNew={startNewLoop} />
        )}
      </Flex>
    </Flex>
  );
};

/** The header's small line under the song's name: the artist. */
const HEADER_SUBLINE = { fontSize: '13px', lineHeight: '18px', fontWeight: '500', color: 'm3.onSurfaceVariant', mt: '1px' } as const;
/** The header's title line: the song's name, or the loop's name in edit mode. Larger on wider screens. */
const titleSize = (compact: boolean, wide = false) => (wide ? (compact ? 26 : 32) : compact ? 20 : 22);
const TITLE_LEADING = 1.2;
const titleType = (compact: boolean, wide = false) =>
  ({
    fontSize: `${titleSize(compact, wide)}px`,
    lineHeight: String(TITLE_LEADING),
    fontWeight: wide ? '650' : '600',
    letterSpacing: wide ? '-0.025em' : '-0.02em',
  }) as const;
const titleLineHeight = (compact: boolean, wide = false) => titleSize(compact, wide) * TITLE_LEADING;
/** One title line and the small line under it, in either view. */
const headerMinHeight = (compact: boolean) => 18 + 1 + titleLineHeight(compact);

/**
 * The song's picture in the header: a small square on phones; wider, the
 * song's cover, growing with the screen's height from 128px to 192px.
 * Editing a loop, smaller, beside the song's name in one line.
 */
const artSize = (wide: boolean, compact: boolean, editing: boolean) => {
  if (editing) return wide ? (compact ? '40px' : '48px') : '32px';
  return wide ? (compact ? '88px' : 'clamp(128px, 18vh, 192px)') : compact ? '44px' : '48px';
};

/**
 * Tablets and desktop: the song as a proper header beside its cover, its
 * name large, the artist under it, then the facts from Song details.
 */
const SongHero = ({ title, facts, compact }: { title: string; facts: string; compact: boolean }) => {
  const { song, artist } = splitTitle(title);
  return (
    <Box flex="1" minW="0">
      <Heading as="h1" {...titleType(compact, true)} noOfLines={2}>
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

/** Editing a loop: the song in one quiet line, its name then the artist. */
const SongLine = ({ title, wide }: { title: string; wide: boolean }) => {
  const { song, artist } = splitTitle(title);
  return (
    <Flex flex="1" minW="0" align="baseline" gap="2" fontSize={wide ? '17px' : '15px'} lineHeight="1.3">
      <Heading as="h1" fontSize="inherit" lineHeight="inherit" fontWeight="600" noOfLines={1} flexShrink={1} minW="0" wordBreak="break-all">
        {song}
      </Heading>
      {artist && (
        <Text fontWeight="500" color="m3.onSurfaceVariant" noOfLines={1} flexShrink={2} minW="0" wordBreak="break-all">
          {artist}
        </Text>
      )}
    </Flex>
  );
};

interface LoopRowProps {
  edit: EditSession;
  /** The loop's colour on the timeline. */
  color: string;
  compact: boolean;
  /** Tablets and desktop: the name at the song header's size; taller ones, its range under it. */
  wide: boolean;
  onRename: (name: string) => void;
}

/**
 * Editing a loop, under the slim song header: the loop's name, which can be
 * typed over, and its range in its colour.
 */
const LoopRow = ({ edit, color, compact, wide, onRename }: LoopRowProps) =>
  wide && !compact ? (
    // Wider: the range under the name, as the artist is under the song's title.
    <Box px="4" maxW="752px" flex="none">
      <LoopNameInput edit={edit} compact={compact} wide={wide} onRename={onRename} />
      <LoopRange edit={edit} color={color} fontSize="16px" mt="1.5" />
    </Box>
  ) : (
    <Flex px="4" align="center" justify="space-between" gap="4" maxW={wide ? '752px' : undefined} flex="none">
      <Box flex="1" minW="0">
        <LoopNameInput edit={edit} compact={compact} wide={wide} onRename={onRename} />
      </Box>
      <LoopRange edit={edit} color={color} fontSize="15px" flex="none" />
    </Flex>
  );

/** The loop's start and end, as it's edited, after a square in its colour, as on its card. */
const LoopRange = ({ edit, color, ...rest }: { edit: EditSession; color: string } & Omit<FlexProps, 'color'>) => (
  <Flex align="center" gap="2" {...rest}>
    <Box aria-hidden flex="none" boxSize="10px" borderRadius="2px" bg={color} />
    <Text data-testid="loop-range" fontSize="inherit" fontWeight="500" color="m3.onSurfaceVariant" sx={{ fontVariantNumeric: 'tabular-nums' }}>
      {formatLoopRange(edit.draft.start_time, edit.draft.end_time)}
    </Text>
  </Flex>
);

const LoopNameInput = ({ edit, compact, wide, onRename }: Omit<LoopRowProps, 'color'>) => (
  <Input
    aria-label="Loop name"
    placeholder={edit.sectionId === null ? 'Name the new loop' : 'Unnamed'}
    value={edit.draft.name}
    maxLength={40}
    autoComplete="off"
    variant="unstyled"
    {...titleType(compact, wide)}
    // The song title's line height exactly, its dashed underline included.
    h={`${titleLineHeight(compact, wide)}px`}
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
const HeaderActions = ({ videoId, sections, onDetails, size }: { videoId: string; sections: Section[]; onDetails: () => void; size: 'md' | 'lg' }) => {
  const iconSize = size === 'lg' ? '22px' : '20px';
  return (
    // Wider, at the top of the header, beside the song's name, rather than centred on the cover.
    <ConnectedButtonGroup size={size} variant="glass" role="group" aria-label="Song" flexShrink={0} holdWidth={2} alignSelf={size === 'lg' ? 'start' : undefined}>
      <IconButton aria-label="Song details" icon={<Icon as={Info} boxSize={iconSize} />} onClick={onDetails} />
      <ShareButton videoId={videoId} savedSections={sections} iconSize={iconSize} />
    </ConnectedButtonGroup>
  );
};

export default LoopPlayerPage;
