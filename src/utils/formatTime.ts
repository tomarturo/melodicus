// Convert a YouTube video duration string to seconds
export const convertDurationToSeconds = (duration: string): number => {
    const matches = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
    if (!matches) return 0;
    const hours = parseInt(matches[1] ?? '') || 0;
    const minutes = parseInt(matches[2] ?? '') || 0;
    const seconds = parseInt(matches[3] ?? '') || 0;
    return hours * 3600 + minutes * 60 + seconds;
  };
  
  // Format a duration in seconds to a human-readable format (HH:MM:SS)
  export const formatSecondsToDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    const pad = (value: number) => (value < 10 ? `0${value}` : value);

    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(remainingSeconds)}`;
    } else {
      return `${pad(minutes)}:${pad(remainingSeconds)}`;
    }
  };

  // Loop boundaries come off the timeline as raw floats (166.61218337538818).
  // Sub-millisecond precision means nothing for a practice loop and only bloats
  // the base64 sharing URL, so round before anything is persisted.
  export const roundSeconds = (seconds: number | string): number => Math.round(Number(seconds) * 1000) / 1000;

/**
 * A playback position as a clock: 1:05, 1:05.3 with tenths, 1:01:05 past an
 * hour. Tenths are cut, not rounded, so 1:59.97 never shows as 2:00.0.
 */
export const formatClock = (seconds: number, { tenths = false }: { tenths?: boolean } = {}): string => {
  // In whole tenths, from the time to the millisecond, so float noise like 64.9999999 reads 1:05.0.
  const totalTenths = Math.floor(Math.round(Math.max(0, seconds) * 1000) / 100);
  const whole = Math.floor(totalTenths / 10);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const secText = String(whole % 60).padStart(2, '0') + (tenths ? `.${totalTenths % 10}` : '');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${secText}` : `${minutes}:${secText}`;
};

/** A loop's bounds and length, to the tenth: "1:02 → 1:14.5 · 12.5 s". Tenths only where a time has them. */
export const formatLoopRange = (start: number, end: number): string => {
  const clock = (time: number) => {
    const rounded = Math.round(time * 10) / 10;
    return formatClock(rounded, { tenths: rounded % 1 !== 0 });
  };
  return `${clock(start)} → ${clock(end)}`;
};

/** A loop's length, to the tenth where it has one: "12 s", "9.5 s". */
export const formatLoopLength = (start: number, end: number): string => {
  const length = Math.round((end - start) * 10) / 10;
  return `${length % 1 ? length.toFixed(1) : length} s`;
};
