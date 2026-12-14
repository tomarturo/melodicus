import { useMemo } from 'react';
import { Button, Icon, IconButton, Input, Text, VStack, useDisclosure } from '@chakra-ui/react';
import { ShareFat } from '@phosphor-icons/react';
import type { Section } from '../sections/types';
import { buildShareUrl } from './shareFormat';
import { useNotify } from '../../lib/notify';
import { track } from '../../lib/analytics';
import Sheet from '../../components/Sheet';

interface ShareButtonProps {
  videoId: string;
  savedSections: Section[];
  /** The icon's size, for a larger button. */
  iconSize?: string;
}

/** Link to this video, carrying its saved loops when there are any. */
export const shareLinkFor = (origin: string, videoId: string, sections: Section[]) =>
  sections.length > 0 ? buildShareUrl(origin, videoId, sections) : `${origin}/video/${encodeURIComponent(videoId)}`;

/**
 * An icon button that opens a copy-link sheet (a dialog from tablet width up). It takes its size and style
 * from the button group it's in. With saved loops the link
 * brings them along; without, it shares the song on its own.
 */
const ShareButton = ({ videoId, savedSections, iconSize = '20px' }: ShareButtonProps) => {
  const notify = useNotify();
  const dialog = useDisclosure();
  const link = useMemo(() => shareLinkFor(window.location.origin, videoId, savedSections), [videoId, savedSections]);
  const count = savedSections.length;

  const copy = () =>
    navigator.clipboard.writeText(link).then(
      () => {
        track('share', { method: 'link', content_type: 'song', loop_count: count });
        notify({ tone: 'success', title: 'Link copied' });
      },
      () => notify({ tone: 'error', title: 'Couldn’t copy the link', description: 'Select it and copy it instead.' }),
    );

  return (
    <>
      <IconButton
        aria-label="Share"
        icon={<Icon as={ShareFat} boxSize={iconSize} />}
        onClick={dialog.onOpen}
        flexShrink={0}
      />
      <Sheet
        isOpen={dialog.isOpen}
        onClose={dialog.onClose}
        title={count > 0 ? 'Share this song and its loops' : 'Share this song'}
        footer={
          <>
            <Button variant="quiet" onClick={() => window.open(link, '_blank')}>
              Open in new tab
            </Button>
            <Button variant="loud" onClick={copy}>
              Copy link
            </Button>
          </>
        }
      >
        <VStack spacing={4} align="stretch">
          <Text>
            {count > 0
              ? `Anyone with this link opens this video with your ${count === 1 ? 'loop' : `${count} loops`}, ready to import.`
              : 'Anyone with this link opens this video in Melodicus.'}
          </Text>
          <Input
            value={link}
            isReadOnly
            aria-label="Share link"
            variant="filled"
            rounded="full"
            bg="bg.muted"
            fontFamily="mono"
            fontSize="sm"
            onFocus={(event) => event.currentTarget.select()}
          />
        </VStack>
      </Sheet>
    </>
  );
};

export default ShareButton;
