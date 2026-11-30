export function mediaUrl(storageKey: string | null | undefined) {
  if (!storageKey) return '';
  const key = storageKey.replace(/^\/+/, '').replace(/^public\//, '');
  return `/api/v1/media/public/${key}`;
}
