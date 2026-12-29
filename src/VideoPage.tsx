import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Flex } from '@chakra-ui/react';
import { Trash } from '@phosphor-icons/react';
import { roundSeconds } from './utils/formatTime';
import { errorCause } from './lib/errors';
import { useNotify } from './lib/notify';
import { pageBefore, storageOf, track } from './lib/analytics';
import { draftToSection, isDraftChanged, useLoopSession } from './features/player/loopSession';
import { trackLoopSessionEvent } from './features/player/loopAnalytics';
import LoopPlayerPage from './features/player/page/LoopPlayerPage';
import { usePlayerController, usePlayerState, useVideoDetails } from './features/player/usePlayer';
import { useSectionMutations, useSectionsQuery } from './features/sections/queries';
import { useSectionsRepository } from './features/sections/useSectionsRepository';
import { isSameLoop, withoutDuplicates, type NewSection, type Section } from './features/sections/types';
import { useIncomingShare } from './features/sharing/useIncomingShare';
import NullVideoPage from './NullVideoPage';

const EMPTY: Section[] = [];
// Marks the ids of loops from a share link that aren't saved yet.
const LINK_LOOP_PREFIX = 'from-link-';

const VideoPage = () => {
  const { videoId } = useParams();
  // The route always supplies an ID; this only guards against a mis-wired route.
  if (!videoId) return <NullVideoPage />;
  // Keyed so that moving to another video starts with fresh state.
  return <VideoPageContent key={videoId} videoId={videoId} />;
};

const VideoPageContent = ({ videoId }: { videoId: string }) => {
  // The player's controls fill the bottom of the screen: its notices show at the top.
  const notify = useNotify({ placement: 'top' });
  const { repo } = useSectionsRepository();

  const { controller, hostRef } = usePlayerController(videoId);
  const { isPlaying, duration: videoLength, playbackRate } = usePlayerState(controller);
  const { title: videoTitle, channelTitle, description } = useVideoDetails(videoId, controller);

  const sectionsQuery = useSectionsQuery(videoId);
  const savedSections = sectionsQuery.data ?? EMPTY;
  const { create, update, remove, importLoops } = useSectionMutations(videoId);
  const video = { videoId, title: videoTitle ?? '' };

  const incomingShare = useIncomingShare();
  const [loopSession, loopState] = useLoopSession(controller, trackLoopSessionEvent);
  const isSavingEditRef = useRef(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const storage = storageOf(repo.kind);

  // Once the title is known, so reports can show songs by name. The page
  // remounts for each video (it's keyed), so this runs once per video opened.
  const openTracked = useRef(false);
  const cameFromShareLink = useRef(incomingShare.loops !== null);
  useEffect(() => {
    if (!videoTitle || openTracked.current) return;
    openTracked.current = true;
    track('video_open', {
      video_id: videoId,
      video_title: videoTitle,
      from_page: pageBefore(),
      from_share_link: cameFromShareLink.current,
    });
  }, [videoTitle, videoId]);

  const showError = (title: string, error: unknown, retry?: () => void) =>
    notify({
      tone: 'error',
      title,
      description: errorCause(error),
      action: retry ? { label: 'Try again', onClick: retry } : undefined,
    });

  const { error: loadError, refetch: refetchSections } = sectionsQuery;
  useEffect(() => {
    if (loadError) showError('Couldn’t load your loops', loadError, () => void refetchSections());
    // Once per failure, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadError]);

  // Loops a share link brought that this song hasn't saved yet. They show and
  // play like saved loops; the first change to any of them (or a new loop, or
  // Save song) saves the song with all of them. Ids mark them until then.
  const linkLoops = useMemo(
    () => (incomingShare.loops ? withoutDuplicates(savedSections, incomingShare.loops) : []),
    [incomingShare.loops, savedSections],
  );
  const sections = useMemo(
    () => [...savedSections, ...linkLoops.map((loop, index) => ({ ...loop, id: `${LINK_LOOP_PREFIX}${index}` }))],
    [savedSections, linkLoops],
  );
  // A deleted loop, or a link's loop that's now saved under a new id, moves the selection on.
  useEffect(() => loopSession.syncSections(sections), [loopSession, sections]);
  const linkLoopIndex = (sectionId: string) =>
    sectionId.startsWith(LINK_LOOP_PREFIX) ? Number(sectionId.slice(LINK_LOOP_PREFIX.length)) : -1;
  const isSavingSong = useRef(false);

  /**
   * Saves the song with the link's loops, as given (already renamed, moved or
   * without a deleted one), then lets the saved loops take their place.
   */
  const saveSongWith = async (loops: NewSection[]) => {
    // Supabase stores the song's title; until it has loaded there's nothing to save it under.
    if (repo.kind !== 'local' && !videoTitle) throw new Error('The video is still loading. Try again in a moment.');
    await importLoops.mutateAsync({ video, loops });
    track('share_import', { storage, loop_count: loops.length });
    incomingShare.dismiss();
  };


  const handleSaveSong = async () => {
    if (isSavingSong.current) return;
    isSavingSong.current = true;
    try {
      await saveSongWith(linkLoops);
      notify({ tone: 'success', title: 'Saved to My songs' });
    } catch (error) {
      showError('Couldn’t save the song', error, () => void handleSaveSong());
    } finally {
      isSavingSong.current = false;
    }
  };



  // Deletes straight away; Undo saves the loop again with the same name and times.
  const handleDeleteSection = (sectionId: string) => {
    const section = sections.find((candidate) => candidate.id === sectionId);
    const linkIndex = linkLoopIndex(sectionId);
    if (linkIndex >= 0) {
      // A change to the link's loops: save the song with the rest of them.
      saveSongWith(linkLoops.filter((_, index) => index !== linkIndex)).then(
        () => {
          track('loop_delete', { storage });
          if (section) notifyDeleted(section);
        },
        (error) => showError('Couldn’t delete the loop', error, () => handleDeleteSection(sectionId)),
      );
      return;
    }
    remove.mutate(sectionId, {
      onSuccess: () => {
        track('loop_delete', { storage });
        if (section) notifyDeleted(section);
      },
      onError: (error) => showError('Couldn’t delete the loop', error, () => handleDeleteSection(sectionId)),
    });
  };

  const notifyDeleted = (section: Section) =>
    notify({
      title: `Deleted “${section.name || 'Unnamed'}”`,
      icon: { as: Trash, color: 'white' },
      duration: 5000,
      action: { label: 'Undo', onClick: () => restoreSection(section) },
    });

  const restoreSection = (section: Section) => {
    create.mutate(
      { video, loop: { name: section.name, start_time: section.start_time, end_time: section.end_time } },
      {
        onSuccess: () => track('loop_delete_undo', { storage }),
        onError: (error) => showError('Couldn’t bring the loop back', error, () => restoreSection(section)),
      },
    );
  };


  /** The saved copy of a loop, once a save has gone through: the same name and bounds. */
  const findSaved = async (loop: NewSection) => {
    const { data } = await refetchSections();
    return data?.find((section) => isSameLoop(section, loop));
  };

  // Save in edit mode: a new loop, or a saved one's name and bounds in one write.
  const handleSaveEdit = async () => {
    const edit = loopSession.getState().edit;
    if (!edit || isSavingEditRef.current) return;
    const original = sections.find((section) => section.id === edit.sectionId);
    if (original && !isDraftChanged(edit)) {
      loopSession.finishEdit(original);
      return;
    }
    const draft = draftToSection(edit.draft);
    // Rounded here so both backends store the same value for the same loop.
    const changes = { ...draft, start_time: roundSeconds(draft.start_time), end_time: roundSeconds(draft.end_time) };
    isSavingEditRef.current = true;
    setIsSavingEdit(true);
    try {
      let saved: Section | undefined;
      const linkIndex = edit.sectionId ? linkLoopIndex(edit.sectionId) : -1;
      if (edit.sectionId === null && linkLoops.length > 0) {
        // A new loop on a song from a link saves the song: the link's loops and this one.
        await saveSongWith([...linkLoops, changes]);
        saved = await findSaved(changes);
      } else if (edit.sectionId === null) {
        saved = await create.mutateAsync({ video, loop: changes });
      } else if (linkIndex >= 0) {
        // A change to one of the link's loops saves the song, with it changed.
        await saveSongWith(linkLoops.map((linkLoop, index) => (index === linkIndex ? changes : linkLoop)));
        saved = await findSaved(changes);
      } else {
        saved = await update.mutateAsync({ sectionId: edit.sectionId, changes });
      }
      if (edit.sectionId === null) {
        track('loop_create', {
          storage,
          duration_s: Math.round(changes.end_time - changes.start_time),
          named: changes.name !== null,
        });
      } else {
        if (edit.draft.name.trim() !== edit.original.name.trim()) track('loop_rename', { storage });
        if (edit.draft.start_time !== edit.original.start_time || edit.draft.end_time !== edit.original.end_time) {
          track('loop_retime', { storage });
        }
      }
      if (saved) loopSession.finishEdit(saved);
      else loopSession.closeEdit(sections);
      notify({ tone: 'success', title: edit.sectionId === null ? 'Loop saved' : 'Changes saved' });
    } catch (error) {
      // Still in edit mode, so Save is the way to try again.
      showError('Couldn’t save the loop', error);
    } finally {
      isSavingEditRef.current = false;
      setIsSavingEdit(false);
    }
  };

  // Cancel in edit mode. Only a change is worth an Undo.
  const handleCancelEdit = () => {
    const edit = loopSession.cancelEdit(sections);
    if (!edit || !isDraftChanged(edit)) return;
    notify({
      title: edit.sectionId === null ? 'New loop discarded' : 'Changes discarded',
      duration: 5000,
      action: { label: 'Undo', onClick: () => loopSession.reopenEdit(edit) },
    });
  };

  const handleDeleteFromEdit = () => {
    const sectionId = loopSession.getState().edit?.sectionId;
    if (!sectionId) return;
    loopSession.closeEdit(sections);
    handleDeleteSection(sectionId);
  };

  return (
    // The panel fills the space the frame leaves. The player fits itself to
    // that height; on a window too short for even its minimum, the panel
    // scrolls inside itself.
    <Flex
      direction="column"
      flex="1"
      minH="0"
      bg="bg.panel"
      borderRadius={['none', 'none', 'xl']}
      overflowX="hidden"
      overflowY="auto"
      overscrollBehavior="contain"
    >
      <Box ref={hostRef} display="none" />
      <LoopPlayerPage
        videoId={videoId}
        title={videoTitle}
        channel={channelTitle}
        description={description}
        duration={videoLength ?? 0}
        controller={controller}
        session={loopSession}
        state={loopState}
        sections={sections}
        isPlaying={isPlaying}
        playbackRate={playbackRate}
        onPlaybackRateChange={(rate) => {
          track('playback_rate_change', { rate });
          controller.setPlaybackRate(rate);
        }}
        linkLoopCount={linkLoops.length}
        isSavingSong={importLoops.isPending && !isSavingEdit}
        onSaveSong={() => void handleSaveSong()}
        isSavingEdit={isSavingEdit}
        onSaveEdit={() => void handleSaveEdit()}
        onCancelEdit={handleCancelEdit}
        onDeleteFromEdit={handleDeleteFromEdit}
        onSelectLoop={(section) => {
          if (section) {
            loopSession.select(section, 'card');
          } else {
            loopSession.selectFullTrack();
          }
        }}
        onDeselectLoop={() => loopSession.selectFullTrack({ keepView: true })}
      />
    </Flex>
  );
};

export default VideoPage;
