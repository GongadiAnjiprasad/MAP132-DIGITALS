// Minimal ambient Cloudflare binding types for the browser app's type-check.
// The app bundles shared modules (e.g. driveOAuth) that also run in the Worker,
// where KV/R2 bindings are injected at runtime. Full fidelity types for the
// Worker entrypoint belong in a dedicated worker tsconfig (@cloudflare/workers-types);
// using them here would override DOM lib Response/Blob types across the SPA.
interface KVNamespace {
  get(key: string, options?: unknown): Promise<any>;
  put(key: string, value: unknown, options?: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: unknown): Promise<any>;
  getWithMetadata(key: string, options?: unknown): Promise<any>;
}
interface R2Bucket {
  get(key: string): Promise<any>;
  put(key: string, value: unknown, options?: unknown): Promise<any>;
  delete(key: string): Promise<void>;
}
interface DurableObjectNamespace {
  idFromName(name: string): any;
  get(id: any): any;
}
interface Fetcher {
  fetch(request: Request): Promise<Response>;
}
