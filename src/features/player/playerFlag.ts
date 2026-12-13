/**
 * The new loop player is behind a flag while it's tried out on real songs.
 * ?player=next turns it on and ?player=old back off; the choice is
 * remembered on this device, so it sticks across songs and visits.
 */
export type PlayerVersion = 'next' | 'old';

const STORAGE_KEY = 'melodicus:player';

export function choosePlayer(search: string, storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null): PlayerVersion {
  const asked = new URLSearchParams(search).get('player');
  try {
    if (asked === 'next') storage?.setItem(STORAGE_KEY, 'next');
    else if (asked === 'old') storage?.removeItem(STORAGE_KEY);
    return storage?.getItem(STORAGE_KEY) === 'next' ? 'next' : asked === 'next' ? 'next' : 'old';
  } catch {
    // Storage can be blocked (private modes, embedded browsers): the link still works for this visit.
    return asked === 'next' ? 'next' : 'old';
  }
}

const safeStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

/** Which player this page shows. Read once per page. */
export const currentPlayer = (): PlayerVersion => choosePlayer(window.location.search, safeStorage());
