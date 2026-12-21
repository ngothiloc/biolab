export const VIDEO_PROGRESS_KEY = "bio-video-current-progress";

export function readVideoProgress() {
  try {
    const value = JSON.parse(localStorage.getItem(VIDEO_PROGRESS_KEY) || "null");
    return value && typeof value.fileName === "string" && Number.isFinite(value.time)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function formatVideoTime(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
