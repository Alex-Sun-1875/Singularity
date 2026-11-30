/** Public Dirichlet placement ID. Still empty: the account is approved, but the
 * unpublished game cannot yet be associated with a Dirichlet media record.
 */
export const TAP_AD_CONFIG={adUnitId:'',loadTimeoutMs:15000} as const;
/** Platform and build profile are separate checks. HTML/dev/test keep free automation. */
export function automationAdAccessRequired(tapMinigame:boolean,profile:'dev'|'test'|'release'):boolean{return tapMinigame&&profile==='release';}
