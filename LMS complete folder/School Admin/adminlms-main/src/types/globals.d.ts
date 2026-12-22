/* Globals shared by the browser scripts. Script load order is defined in index.html / scorm-player.html. */

interface LuConfig {
  /** Origin that serves scorm-player.html + scorm-sw.js. Empty = same origin as the Admin. */
  scormPlayerOrigin: string;
  /**
   * Base URL of the ALS backend that answers GET /me/access (permissions.ts).
   * Empty = use the frontend-only mock accounts (today).
   */
  accessApiBaseUrl?: string;
}

/** Browser persistence (src/app/store.ts). */
interface StoreApi {
  KEY: string;
  load(): SavedState | null;
  save(state: SavedState): boolean;
  putPackage(id: string, blob: Blob): Promise<IDBValidKey>;
  getPackage(id: string): Promise<Blob | undefined>;
  deletePackage(id: string): Promise<undefined>;
}

interface Window {
  LU_CONFIG?: LuConfig;
  DB: SeedDatabase;
  Store: StoreApi;
  Catalog: typeof Catalog;
  Scorm: typeof Scorm;
  /** SCORM 1.2 API exposed to the SCO by the preview player. */
  API?: Scorm12Api;
  /** SCORM 2004 API exposed to the SCO by the preview player. */
  API_1484_11?: Scorm2004Api;
}

/** Present only when catalog.js / scorm.js are loaded by Node (CommonJS) for tests. */
declare var module: { exports: unknown } | undefined;

declare var Store: StoreApi;
