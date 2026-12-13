import { useState } from 'react';
import { Box, type BoxProps } from '@chakra-ui/react';

/**
 * The 16:9 thumbnail, with no letterbox bars (default.jpg and hqdefault.jpg
 * are 4:3 with black bars, which would show in the crop and darken the wash).
 * For music uploads its middle square is the cover art: YouTube centres the
 * square cover and fills either side with a blurred copy of it.
 */
export const songThumbnail = (videoId: string) => `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;

/** Fades in once loaded; gone if the image can't load. */
const useLoaded = () => {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading');
  return {
    state,
    imgProps: { onLoad: () => setState('loaded'), onError: () => setState('failed') },
  };
};

/** The song's picture as a square: the middle of its thumbnail. */
export const SongArt = ({ videoId, size, ...rest }: { videoId: string; size: number } & BoxProps) => {
  const { state, imgProps } = useLoaded();
  return (
    <Box
      flex="none"
      w={`${size}px`}
      h={`${size}px`}
      borderRadius="m3.small"
      overflow="hidden"
      bg="wash"
      boxShadow="raised"
      position="relative"
      // A hairline drawn over the picture, so a white or black cover still has an edge.
      _after={{ content: '""', position: 'absolute', inset: 0, borderRadius: 'inherit', boxShadow: 'inset 0 0 0 1px var(--chakra-colors-hairline-strong)' }}
      {...rest}
    >
      {state !== 'failed' && (
        <Box
          as="img"
          src={songThumbnail(videoId)}
          alt=""
          w="100%"
          h="100%"
          objectFit="cover"
          opacity={state === 'loaded' ? 1 : 0}
          transition="opacity 0.4s"
          {...imgProps}
        />
      )}
    </Box>
  );
};

/**
 * Solid behind the header, then an eased fade (quick at first, settling to
 * nothing) through the gap below it, ending at the line over the timeline.
 */
const WASH_FADE =
  'linear-gradient(to bottom, #000 65%, rgba(0,0,0,0.8) 74%, rgba(0,0,0,0.5) 83%, rgba(0,0,0,0.22) 91%, rgba(0,0,0,0.06) 97%, transparent)';

/**
 * The song's colours as a soft wash behind the header: its thumbnail, blurred
 * past recognition and faint, fading into the page below. Faint enough that
 * the header's text keeps its contrast over any picture.
 */
export const SongWash = ({ videoId, ...rest }: { videoId: string } & BoxProps) => {
  const { state, imgProps } = useLoaded();
  if (state === 'failed') return null;
  return (
    <Box
      aria-hidden
      data-song-wash
      position="absolute"
      overflow="hidden"
      pointerEvents="none"
      sx={{ maskImage: WASH_FADE, WebkitMaskImage: WASH_FADE }}
      {...rest}
    >
      <Box
        as="img"
        src={songThumbnail(videoId)}
        alt=""
        position="absolute"
        inset="0"
        w="100%"
        h="100%"
        // Stretched to the box, so a wide header spreads the picture's
        // colours along it rather than showing a blurred middle of it.
        objectFit="fill"
        // Scaled up, so the blur's soft edges fall outside the box. Its own
        // layer, so the blur is drawn once rather than on every repaint.
        transform="scale(1.4)"
        willChange="transform"
        filter="blur(40px) saturate(1.6)"
        opacity={state === 'loaded' ? 0.32 : 0}
        transition="opacity 0.6s"
        {...imgProps}
      />
    </Box>
  );
};
