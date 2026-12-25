export const PREVIEW_FRAME_WIDTH: number
export function pruneUnreachableMinWidth(
  css: string,
  viewportWidth?: number,
): { css: string; removedBlocks: number; removedBytes: number }
