export const publicAssetTypes: Readonly<Record<string, string>>
export function isLoginDocument(path: string): boolean
export function isPublicAsset(path: string): boolean
export function isCourseDocument(path: string): boolean
export function loginLocation(url: URL): string
export function loginRequired(request: Request): Response
