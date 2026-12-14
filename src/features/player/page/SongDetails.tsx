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
 * What we know about the song, from what the player already fetched
 * (docs/song-details-plan.md): its thumbnail, name and artist, channel,
 * length, loops and description, and a way back to the video on YouTube.
 */
const SongDetails = ({ isOpen, onClose, videoId, title, channel, description, duration, loopCount }: SongDetailsProps) => {
  const { song, artist } = splitTitle(title);
  const [showAll, setShowAll] = useState(false);
  // The channel is often just the artist again.
  const facts = [channel === artist ? null : channel, duration > 0 ? formatClock(duration) : null, `${loopCount} ${loopCount === 1 ? 'loop' : 'loops'}`].filter(Boolean);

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
        {facts.join(' · ')}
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
