export const SDK_STAMP_TOKEN: string
export function sdkCacheStamp(sdkRoot: string): string
export function applySdkStamp(html: string, stamp?: string): string
export function stampSdkHtmlFiles(sdkRoot: string, destDir?: string): string
