import type { ElementType, ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Flex, Grid, GridItem, Heading, Icon, Image, SimpleGrid, Stack, Text } from '@chakra-ui/react';
import {
  ArrowRight,
  MagnifyingGlass,
  MusicNotes,
  ShareFat,
  Gauge,
  Repeat,
  UserCircleDashed,
} from '@phosphor-icons/react';
import { DEMO_LOOPS, DEMO_VIDEO_ID, demoPath } from './demo';
import { DemoCards, LoopPicture, PartsPicture, SpeedPicture } from './PlayerPictures';

/**
 * Below the search on the homepage, for someone new: how Melodicus works, a
 * song to try it on, and what they get. The pictures are drawn from the
 * app's own controls, so they read as the real thing.
 */


// ---------------------------------------------------------------- Pictures

/**
 * The picture at the top of a step's tile, on the tile's own white: an inset
 * in the page's off-white would stripe page, card, page. A hairline sets it
 * apart from the copy below.
 */
const Stage = ({ children }: { children: ReactNode }) => (
  <Flex h="176px" align="center" justify="center" px={6} py={5} borderBottom="1px" borderColor="border.subtle" overflow="hidden" aria-hidden>
    {children}
  </Flex>
);

/** A placeholder result row: a thumbnail and two lines of text. */
const ResultSketch = ({ faded }: { faded?: boolean }) => (
  <Flex gap={2.5} align="center" opacity={faded ? 0.5 : 1}>
    <Flex w="72px" flexShrink={0} aspectRatio={16 / 9} borderRadius="md" bgGradient="linear(135deg, #3A3B40, ink)" align="center" justify="center">
      <Box borderLeft="8px solid rgba(255,255,255,0.85)" borderY="5px solid transparent" />
    </Flex>
    <Stack flex="1" spacing={1.5}>
      <Box h="8px" borderRadius="sm" bg="bg.mutedHover" />
      <Box h="8px" w="55%" borderRadius="sm" bg="bg.muted" />
    </Stack>
  </Flex>
);

const SearchPicture = () => (
  <Stack w="100%" spacing={2.5}>
    {/* The search bar in small: the Input `bar` variant's raised pill, and its
        loud submit button. */}
    <Flex
      h="38px"
      align="center"
      justify="space-between"
      pl={4}
      pr="3px"
      borderRadius="m3.full"
      bg="m3.surfaceContainerLowest"
      border="1px solid"
      borderColor="hairline.strong"
      boxShadow="raised"
      fontSize="sm"
      color="m3.onSurface"
    >
      <Text as="span">
        kid charlemagne steely dan
        <Box
          as="span"
          display="inline-block"
          w="1.5px"
          h="16px"
          ml="1px"
          verticalAlign="-3px"
          bg="m3.onSurface"
          sx={{ animation: 'home-blink 1.1s steps(1) infinite', '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}
        />
      </Text>
      <Flex
        w="30px"
        h="30px"
        flexShrink={0}
        align="center"
        justify="center"
        borderRadius="m3.full"
        bg="m3.primaryContainer"
        border="1px solid"
        borderColor="edge.tonal"
        boxShadow="raised"
        color="m3.primary"
      >
        <Icon as={MagnifyingGlass} boxSize="15px" />
      </Flex>
    </Flex>
    <ResultSketch />
    <ResultSketch faded />
  </Stack>
);


// ---------------------------------------------------------------- Sections

const STEPS = [
  { title: 'Find a song', body: 'Search by title and artist, or paste a YouTube link.', picture: <SearchPicture /> },
  { title: 'Loop the hard part', body: 'Tap + for a new loop, then drag its edges to fit the part. It repeats until you stop it.', picture: <LoopPicture /> },
  { title: 'Slow it down', body: 'Drop to half speed to hear every note, then speed back up as it sticks.', picture: <SpeedPicture /> },
];

const HowItWorks = () => (
  <Box as="section" aria-labelledby="how-it-works">
    <Heading id="how-it-works" as="h2" size="lg" color="fg.strong" textAlign="center" mb={7} sx={{ textWrap: 'balance' }}>
      Tackle hard songs one part at a time
    </Heading>
    {/* Each step is one tile: its picture, then its number, title and copy. */}
    <SimpleGrid as="ol" listStyleType="none" columns={{ base: 1, md: 3 }} spacing={6}>
      {STEPS.map((step, index) => (
        <Stack as="li" key={step.title} spacing={0} bg="bg.surface" border="1px" borderColor="border.subtle" borderRadius="xl" overflow="hidden">
          <Stage>{step.picture}</Stage>
          <Stack spacing={2.5} px={5} pt={5} pb={5}>
            <Flex as="h3" align="center" gap={2.5} fontSize="lg" fontWeight="semibold" color="fg.strong">
              <Flex as="span" w="24px" h="24px" flexShrink={0} align="center" justify="center" borderRadius="full" bg="ink" color="white" fontSize="13px" fontWeight="bold" lineHeight={1} aria-hidden>
                {/* Trimmed to the digit's own height, so it centers in the circle
                    (as in HintBadge); line-height 1 covers browsers without text-box. */}
                <Box as="span" display="block" sx={{ textBox: 'trim-both cap alphabetic' }}>
                  {index + 1}
                </Box>
              </Flex>
              {step.title}
            </Flex>
            <Text color="fg.muted" fontSize="15px" lineHeight="1.5">
              {step.body}
            </Text>
          </Stack>
        </Stack>
      ))}
    </SimpleGrid>
  </Box>
);

/** The homepage's dark bands: the demo and the closing call to action share one look. */
const DARK_BAND = {
  bg: 'ink',
  color: 'chrome.fg',
  borderRadius: '2xl',
  p: { base: 6, md: 8 },
} as const;

const DemoSong = () => (
  <Grid
    as="section"
    aria-labelledby="demo-song"
    templateColumns={{ base: 'minmax(0, 1fr)', md: 'minmax(0, 1.1fr) minmax(0, 1fr)' }}
    gap={7}
    alignItems="center"
    {...DARK_BAND}
  >
    <Box>
      <Heading id="demo-song" as="h2" size="lg" color="white" mb={2.5}>
        Try it on a guitar solo
      </Heading>
      <Text color="chrome.fgMuted" fontSize="md" lineHeight="1.5" mb={6}>
        {DEMO_LOOPS.length > 0
          ? 'We’ve split the solo into short parts. Press play, pick a part, then slow it down.'
          : 'Press play, tap + to loop a part, then slow it down.'}
      </Text>
      <Button
        as={RouterLink}
        to={demoPath()}
        variant="loudInverse"
        size="lg"
        rightIcon={<Icon as={ArrowRight} weight="bold" boxSize="16px" />}
      >
        Open the demo
      </Button>
    </Box>
    <Stack spacing={3} p={3.5} bg="chrome.raised" border="1px" borderColor="whiteAlpha.100" borderRadius="xl" aria-hidden>
      <Image
        src={`https://img.youtube.com/vi/${DEMO_VIDEO_ID}/hqdefault.jpg`}
        alt=""
        aspectRatio={16 / 9}
        objectFit="cover"
        borderRadius="lg"
        bg="whiteAlpha.100"
      />
      {DEMO_LOOPS.length > 0 && <DemoCards />}
    </Stack>
  </Grid>
);

// ---------------------------------------------------------------- Built for practice

/** How much of the grid a tile takes: a 2×2 square or a 1×1 square. */
type Size = 'feature' | 'square';

/*
 * Four columns on laptops: the big square, and four small ones beside it.
 *   [ Keep track       ][ Loops      ][ Speed  ]
 *   [ (2×2)            ][ No account ][ Share  ]
 */
const FEATURES: Array<{ icon: ElementType; title: string; body: string; size: Size }> = [
  {
    icon: MusicNotes,
    title: 'Keep track of every part',
    body: 'Every loop is named and saved with its song, so your parts are there next time.',
    size: 'feature',
  },
  { icon: Repeat, title: 'Unlimited loops', body: 'Mark as many parts as the song needs.', size: 'square' },
  { icon: Gauge, title: '0.25x to 2x', body: 'Slow down without dropping the pitch.', size: 'square' },
  {
    icon: UserCircleDashed,
    title: 'No account needed',
    body: 'Everything works right away. Log in when you want to keep your songs.',
    size: 'square',
  },
  { icon: ShareFat, title: 'Share your songs', body: 'Send a link and your teacher or bandmate gets the same loops.', size: 'square' },
];

// ---- The big tile's picture: the demo's solo, broken into its parts.

// The stretch of the song the picture shows, in seconds (2:10 to 3:05).

const WhatYouGet = () => (
  <Box as="section" aria-labelledby="what-you-get">
    <Heading id="what-you-get" as="h2" size="lg" color="fg.strong" mb={6}>
      Built for practice
    </Heading>
    <Grid
      as="ul"
      listStyleType="none"
      templateColumns={{ base: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }}
      // On laptops both rows are one height, near square, growing together
      // when one tile's copy needs more room.
      autoRows={{ lg: 'minmax(232px, 1fr)' }}
      gap={3}
    >
      {FEATURES.map((feature) => {
        const isFeature = feature.size === 'feature';
        return (
          <GridItem
            as="li"
            key={feature.title}
            // Two columns on tablets: the big tile spans the row and the rest
            // pair up. Four on laptops, where the small tiles are squares.
            colSpan={{ base: 1, md: isFeature ? 2 : 1, lg: feature.size === 'square' ? 1 : 2 }}
            rowSpan={{ base: 1, lg: isFeature ? 2 : 1 }}
            display="flex"
            flexDirection="column"
            justifyContent="space-between"
            gap={6}
            p={6}
            bg="bg.surface"
            border="1px"
            borderColor="border.subtle"
            borderRadius="xl"
          >
            {/* The big tile shows its promise; the rest an icon. */}
            {isFeature ? (
              // Centered in the room the title and copy leave.
              <Flex flex="1" direction="column" justify="center">
                <PartsPicture />
              </Flex>
            ) : (
              <Flex boxSize="48px" align="center" justify="center" borderRadius="xl" bg="purple.50" color="purple.700" flexShrink={0} aria-hidden>
                <Icon as={feature.icon} boxSize="28px" />
              </Flex>
            )}
            <Stack spacing={isFeature ? 2 : 1.5}>
              <Heading as="h3" fontSize={isFeature ? { base: 'xl', lg: '2xl' } : 'lg'} fontWeight="semibold" color="fg.strong">
                {feature.title}
              </Heading>
              <Text color="fg.muted" fontSize={isFeature ? 'md' : '15px'} lineHeight="1.5" maxW="44ch">
                {feature.body}
              </Text>
            </Stack>
          </GridItem>
        );
      })}
    </Grid>
  </Box>
);

// The band's vertical padding, which the repeat signs reach past to its edges.
const CTA_PAD_Y = { base: 10, md: 14 } as const;

/**
 * A repeat sign, as in sheet music: a thick bar, a thin bar and two dots
 * facing the music to repeat. The bars run 80% of the band's height,
 * centered; the dots keep the logomark's size and spacing. In the grey of
 * the demo card's thumbnail block: whiteAlpha.100 over the card, which is
 * ink.hover as a solid. The end sign is the start sign mirrored.
 */
const RepeatSign = ({ end = false }: { end?: boolean }) => (
  <Flex
    alignSelf="stretch"
    my={{ base: -CTA_PAD_Y.base, md: -CTA_PAD_Y.md }}
    direction={end ? 'row-reverse' : 'row'}
    align="center"
    gap={{ base: '3px', md: '6px' }}
    flexShrink={0}
    color="ink.hover"
    aria-hidden
  >
    <Box w={{ base: '6px', md: '10px' }} h="80%" bg="currentColor" />
    <Box w={{ base: '2px', md: '4px' }} h="80%" bg="currentColor" />
    <Flex direction="column" justify="center" gap={{ base: '14px', md: '24px' }} ml={end ? 0 : { base: '4px', md: '6px' }} mr={end ? { base: '4px', md: '6px' } : 0}>
      <Box boxSize={{ base: '7px', md: '12px' }} borderRadius="full" bg="currentColor" />
      <Box boxSize={{ base: '7px', md: '12px' }} borderRadius="full" bg="currentColor" />
    </Flex>
  </Flex>
);

/** The page's last word: back up to the search, ready to type, between repeat signs. */
const FindYourSong = ({ onFindSong }: { onFindSong: () => void }) => (
  <Flex
    as="section"
    aria-labelledby="find-your-song"
    align="center"
    // The signs sit at the band's sides, inside its 24px (32px from tablets) padding.
    justify="space-between"
    gap={{ base: 3, sm: 6 }}
    {...DARK_BAND}
    py={CTA_PAD_Y}
    overflow="hidden"
  >
    <RepeatSign />
    <Stack flex="1" align="center" spacing={6} textAlign="center" minW="0">
      <Heading id="find-your-song" as="h2" size="xl" color="white" sx={{ textWrap: 'balance' }}>
        What will you learn first?
      </Heading>
      <Button
        variant="loudInverse"
        size="lg"
        leftIcon={<Icon as={MagnifyingGlass} weight="bold" boxSize="18px" />}
        onClick={onFindSong}
      >
        Find your song
      </Button>
    </Stack>
    <RepeatSign end />
  </Flex>
);

const HomeStory = ({ onFindSong }: { onFindSong: () => void }) => (
  <Stack
    spacing={{ base: 14, md: 20 }}
    sx={{
      '@keyframes home-blink': { '50%': { opacity: 0 } },
    }}
  >
    <HowItWorks />
    <DemoSong />
    <WhatYouGet />
    <FindYourSong onFindSong={onFindSong} />
  </Stack>
);

export default HomeStory;
