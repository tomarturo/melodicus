import type { ReactNode } from 'react';
import { Box, Button, Flex, Icon, IconButton, Text } from '@chakra-ui/react';
import { Minus, Plus } from '@phosphor-icons/react';
import ConnectedButtonGroup from '../../components/ConnectedButtonGroup';
import { FAMILY_HUES, loopInk } from '../../theme/loopColors';
import { formatClock } from '../../utils/formatTime';
import { LoopCard } from '../player/page/LoopCards';
import { loopFamilies, type LoopFamily } from '../player/loopFamilies';
import { GripTab, TICK_COLOR } from '../player/timeline/LoopTimeline';
import { loopBlockStyle } from '../player/timeline/loopStyles';
import { NEST_INSET_PX } from '../player/timeline/timelineGeometry';
import { DEMO_LOOPS } from './demo';

/*
 * The homepage's pictures of the player, drawn with the player's own parts:
 * its loop families' colours and block styles, the handles' grip tabs, the cards and the
 * speed group. Each picture is inert: its buttons are real, but can't be
 * reached, pressed or read out.
 */

/** Holds a picture's real controls out of reach: no focus, no taps, not read out. */
const Inert = ({ children }: { children: ReactNode }) => (
  <Box {...{ inert: '' }} aria-hidden pointerEvents="none" w="100%">
    {children}
  </Box>
);

interface BandLoop {
  start: number;
  end: number;
  family: Pick<LoopFamily, 'hue' | 'role' | 'alt'>;
  /** How far it's inset: 1 for a loop inside a longer one. */
  depth?: number;
  selected?: boolean;
}

interface MiniBandProps {
  /** The stretch of the song shown, in seconds. */
  from: number;
  to: number;
  loops?: BandLoop[];
  /** A loop being edited: its edges get the handles' grip tabs. */
  draft?: BandLoop;
  /** The playhead sweeps across this stretch, over and over. */
  sweep: [number, number];
  /** Times labelled under the band. */
  labels: number[];
  /** Seconds between ticks. */
  tick: number;
  height: string | Record<string, string>;
}

/** A still of the timeline: the tonal band, its ticks, loop blocks, and a playhead looping a stretch. */
const MiniBand = ({ from, to, loops = [], draft, sweep, labels, tick, height }: MiniBandProps) => {
  const at = (seconds: number) => `${((seconds - from) / (to - from)) * 100}%`;
  const span = (loop: BandLoop) => ({ left: at(loop.start), width: `calc(${at(loop.end)} - ${at(loop.start)})` });
  const ticks = [];
  for (let time = Math.ceil(from / tick) * tick; time <= to; time += tick) {
    const tall = Math.round(time / tick) % 2 === 0;
    ticks.push(<line key={time} x1={at(time)} x2={at(time)} y1={tall ? '19%' : '35%'} y2={tall ? '81%' : '65%'} />);
  }
  return (
    <Box>
      <Box position="relative" h={height} borderRadius="m3.large" bg="m3.surfaceContainer" overflow="hidden">
        <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          <g stroke={TICK_COLOR} strokeWidth="1.5" strokeLinecap="round">
            {ticks}
          </g>
        </svg>
        <Box position="absolute" inset="10px 0">
          {loops.map((loop) => (
            <Box
              key={`${loop.start}-${loop.end}`}
              position="absolute"
              top={`${(loop.depth ?? 0) * NEST_INSET_PX}px`}
              bottom={`${(loop.depth ?? 0) * NEST_INSET_PX}px`}
              borderRadius="m3.medium"
              borderStyle="solid"
              style={{ ...span(loop), ...loopBlockStyle(loop.family, { selected: loop.selected }) }}
            />
          ))}
          {draft && (
            <Box
              position="absolute"
              top="0"
              bottom="0"
              borderRadius="m3.medium"
              borderStyle="solid"
              style={{ ...span(draft), ...loopBlockStyle(draft.family, { selected: true }) }}
            >
              {(['start', 'end'] as const).map((edge) => (
                // The handle's line, with its grip tab, as LoopTimeline draws it.
                <Box
                  key={edge}
                  position="absolute"
                  top="0"
                  bottom="0"
                  left={edge === 'end' ? '100%' : '0'}
                  w="3px"
                  ml="-1.5px"
                  borderRadius="2px"
                  style={{ backgroundColor: loopInk(draft.family.hue) }}
                >
                  <GripTab isEnd={edge === 'end'} color={loopInk(draft.family.hue)} />
                </Box>
              ))}
            </Box>
          )}
          <Box
            position="absolute"
            top="-10px"
            bottom="-10px"
            w="2px"
            ml="-1px"
            bg="m3.onSurface"
            left={at(sweep[0])}
            sx={{
              [`@keyframes home-sweep-${sweep[0]}-${sweep[1]}`]: { from: { left: at(sweep[0]) }, to: { left: at(sweep[1]) } },
              animation: `home-sweep-${sweep[0]}-${sweep[1]} 2.8s linear infinite`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none', left: at((sweep[0] + sweep[1]) / 2) },
            }}
          />
        </Box>
      </Box>
      <Box position="relative" h="18px" mt="6px" fontSize="13px" color="m3.onSurfaceVariant" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {labels.map((time) => (
          <Text key={time} as="span" position="absolute" left={at(time)} transform="translateX(-50%)" lineHeight="1">
            {formatClock(time)}
          </Text>
        ))}
      </Box>
    </Box>
  );
};

const PICTURE_FAMILY = { hue: FAMILY_HUES[1], role: 'standalone', alt: false } as const;

/** Making a loop: a new loop on the timeline, its edges held by the handles, the playhead looping it. */
export const LoopPicture = () => (
  <Inert>
    <MiniBand
      from={131}
      to={150}
      draft={{ start: 136, end: 145, family: PICTURE_FAMILY }}
      sweep={[136, 145]}
      labels={[136, 145]}
      tick={1}
      height="96px"
    />
  </Inert>
);

/** The speed group from the player's footer, set to ¾ speed. */
export const SpeedPicture = () => (
  <Inert>
    <Flex justify="center">
      <ConnectedButtonGroup size="lg" variant="pill">
        <IconButton aria-label="Slower" icon={<Icon as={Minus} boxSize="20px" />} />
        <Button minW="84px" fontWeight="650" sx={{ '--rest-width': '84px', fontVariantNumeric: 'tabular-nums' }}>
          0.75×
        </Button>
        <IconButton aria-label="Faster" icon={<Icon as={Plus} boxSize="20px" />} />
      </ConnectedButtonGroup>
    </Flex>
  </Inert>
);

// The demo's loops, coloured by family as the player colours them.
const DEMO_FAMILIES = loopFamilies(DEMO_LOOPS.map((loop, index) => ({ ...loop, id: String(index) })));
const DEMO = DEMO_LOOPS.map((loop, index) => {
  const family = DEMO_FAMILIES.get(String(index))!;
  return { ...loop, family, color: loopInk(family.hue) };
});
const FULL_SOLO = DEMO[0];
const SOLO_PARTS = DEMO.filter((loop) => loop.name?.startsWith('Solo part'));
// The part shown as picked, with the playhead inside it.
const PICKED = SOLO_PARTS[1];

/** A row of the player's cards, cut off at the edge with the carousel's fade. */
const CardRow = ({ selected }: { selected?: (typeof DEMO)[number] }) => (
  <Flex
    as="ul"
    listStyleType="none"
    gap="2"
    overflow="hidden"
    sx={{
      maskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)',
      WebkitMaskImage: 'linear-gradient(90deg, #000 calc(100% - 28px), transparent)',
    }}
  >
    {DEMO.map((loop) => (
      <LoopCard
        key={loop.name}
        id={loop.name ?? ''}
        color={loop.color}
        name={loop.name ?? ''}
        range={[formatClock(loop.start_time), formatClock(loop.end_time)]}
        isSelected={loop === selected}
        onSelect={() => {}}
        onEdit={() => {}}
      />
    ))}
  </Flex>
);

/** A song split into parts: the solo with its parts inset inside it, one picked and playing, and their cards. */
export const PartsPicture = () => (
  <Inert>
    <Flex direction="column" gap="4">
      {FULL_SOLO && PICKED && (
        <MiniBand
          from={130}
          to={185}
          loops={[
            { start: FULL_SOLO.start_time, end: FULL_SOLO.end_time, family: FULL_SOLO.family },
            ...SOLO_PARTS.map((part) => ({ start: part.start_time, end: part.end_time, family: part.family, depth: 1, selected: part === PICKED })),
          ]}
          sweep={[PICKED.start_time, PICKED.end_time]}
          labels={[FULL_SOLO.start_time, FULL_SOLO.end_time]}
          tick={2}
          // Tall enough for the parts to sit inset inside the solo, as on the player.
          height={{ base: '128px', md: '144px' }}
        />
      )}
      <CardRow selected={PICKED} />
    </Flex>
  </Inert>
);

/** The demo song's cards, for the demo panel. */
export const DemoCards = () => (
  <Inert>
    <CardRow selected={FULL_SOLO} />
  </Inert>
);
