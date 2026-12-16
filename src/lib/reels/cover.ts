// Which slide is a reel's thumbnail: the one the user picked on Export, else the first slide.
export function coverIndex(frames: { id: string }[], coverId: string | null | undefined): number {
  if (!coverId) return 0;
  const i = frames.findIndex((f) => f.id === coverId);
  return i < 0 ? 0 : i;
}
