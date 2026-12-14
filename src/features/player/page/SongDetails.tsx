import { useState } from 'react';
import { Box, Button, Image, Text } from '@chakra-ui/react';
import Sheet from '../../../components/Sheet';
import { formatClock } from '../../../utils/formatTime';
import { splitTitle } from './songTitle';
import { songThumbnail } from './SongArt';

interface SongDetailsProps {
  isOpen: boolean;
  onClose: () => void;
  videoId: string;
  title: string;
  channel: string | null;
  description: string | null;
  /** In seconds; 0 until it's known. */
  duration: number;
  loopCount: number;
}

/**
 * The song's facts on one line: its channel (unless that's just the artist
 * again, or their Topic channel), its length once known, and how many loops it has.
 */
export const songFacts = ({ title, channel, duration, loopCount }: { title: string; channel: string | null; duration: number; loopCount: number }) => {
  const { artist } = splitTitle(title);
  // YouTube's auto-generated "Artist - Topic" channels are the artist too.
  const sameAsArtist = channel !== null && channel.replace(/\s+-\s+Topic$/, '') === artist;
  return [sameAsArtist ? null : channel, duration > 0 ? formatClock(duration) : null, `${loopCount} ${loopCount === 1 ? 'loop' : 'loops'}`]
    .filter(Boolean)
    .join(' · ');
};

/**
 * What we know about the song, from what the player already fetched
 * (docs/song-details-plan.md): its thumbnail, name and artist, channel,
 * length, loops and description, and a way back to the video on YouTube.
 */
const SongDetails = ({ isOpen, onClose, videoId, title, channel, description, duration, loopCount }: SongDetailsProps) => {
  const { song, artist } = splitTitle(title);
  const [showAll, setShowAll] = useState(false);

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={song}
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Close
          </Button>
          <Button as="a" variant="loud" href={`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`} target="_blank" rel="noopener noreferrer">
            Open on YouTube
          </Button>
        </>
      }
    >
      {artist && (
        <Text fontSize="15px" fontWeight="500" color="m3.onSurfaceVariant" mt="-1" mb="4">
          {artist}
        </Text>
      )}
      {/* The whole thumbnail, as in the search results: for music uploads,
          YouTube's own blurred padding around the square cover art. */}
      <Box borderRadius="m3.large" overflow="hidden" bg="wash" aspectRatio={16 / 9} boxShadow="raised">
        <Image src={songThumbnail(videoId)} alt="" w="100%" h="100%" objectFit="cover" />
      </Box>
      <Text fontSize="14px" color="m3.onSurfaceVariant" mt="4" sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {songFacts({ title, channel, duration, loopCount })}
      </Text>
      {description && (
        <Box mt="3">
          <Text fontSize="14px" whiteSpace="pre-line" noOfLines={showAll ? undefined : 4}>
            {showAll ? description : description.replace(/\n\s*\n/g, '\n')}
          </Text>
          <Button variant="link" size="sm" mt="1" color="m3.primary" onClick={() => setShowAll((all) => !all)}>
            {showAll ? 'Less' : 'More'}
          </Button>
        </Box>
      )}
    </Sheet>
  );
};

export default SongDetails;
