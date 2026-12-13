import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Icon, IconButton, Input, InputGroup, InputRightElement } from '@chakra-ui/react';
import { ArrowRight } from '@phosphor-icons/react';
import HintRow from './HintRow';
import { SONG_INPUT_ERRORS, readSongInput, type SongInputError } from '../features/search/songInput';

/**
 * Paste a YouTube link and open the video here. A link it can't read gets the
 * try-again badge instead of a broken video page.
 */
const VideoLinkForm = () => {
  const navigate = useNavigate();
  const [videoLink, setVideoLink] = useState('');
  // Words without a link get the "paste a link" error: there's no search here.
  const [error, setError] = useState<SongInputError | null>(null);
  const isInvalid = error !== null;

  const openVideo = (event: FormEvent) => {
    event.preventDefault();
    const input = readSongInput(videoLink);
    if (input.kind === 'video') navigate(`/video/${input.videoId}`);
    else setError(input.kind === 'badLink' ? input.reason : 'empty');
  };

  return (
    <form onSubmit={openVideo} noValidate>
      <InputGroup>
        <Input
          variant="bar"
          pe="14"
          type="url"
          aria-label="YouTube link"
          aria-invalid={isInvalid}
          placeholder="Paste a YouTube link"
          value={videoLink}
          onChange={(event) => {
            setVideoLink(event.target.value);
            setError(null);
          }}
        />
        {/* The bar's height, so the button sits in its middle. */}
        <InputRightElement h="12" w="12">
          <IconButton
            type="submit"
            aria-label="Open video"
            icon={<Icon as={ArrowRight} boxSize="20px" />}
            size="md"
            variant="loud"
          />
        </InputRightElement>
      </InputGroup>
      {isInvalid && (
        <Box mt={3}>
          <HintRow tone="error" badge="try again">
            {error === 'empty' ? 'Paste a link to a YouTube video.' : error && SONG_INPUT_ERRORS[error]}
          </HintRow>
        </Box>
      )}
    </form>
  );
};

export default VideoLinkForm;
