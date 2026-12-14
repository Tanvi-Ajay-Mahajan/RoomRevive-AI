/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * On-device data backend.
 *
 * RoomRevive works with Supabase when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
 * are configured. When they are not, this module provides the same small API
 * surface the app uses (auth, table queries and file storage) backed by
 * IndexedDB + localStorage so every feature still works on the user's device.
 *
 * It intentionally mirrors the subset of the supabase-js client used by the app
 * (from().select().eq().order().limit().single()/maybeSingle(), insert/update/
 * delete, storage upload/remove/createSignedUrl and auth session handling).
 */

type Row = Record<string, any>;

interface QueryError {
  message: string;
}

interface QueryResult {
  data: any;
  error: QueryError | null;
}

interface Filter {
  column: string;
  value: any;
}

const DATA_KEY = 'roomrevive.local.data.v1';
const ACCOUNTS_KEY = 'roomrevive.local.accounts.v1';
const SESSION_KEY = 'roomrevive.local.session.v1';
const FILE_DB = 'roomrevive-local-files';
const FILE_STORE = 'files';

const memoryStore = new Map<string, string>();

function readKey(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return memoryStore.get(key) ?? null;
  }
}

function writeKey(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    memoryStore.set(key, value);
  }
}

function removeKey(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    memoryStore.delete(key);
  }
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `local-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'string') return err;
  return 'Something went wrong while saving on this device.';
}

/* ------------------------------------------------------------------ tables */

type Tables = Record<string, Row[]>;

function readData(): Tables {
  const raw = readKey(DATA_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Tables;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeData(data: Tables) {
  writeKey(DATA_KEY, JSON.stringify(data));
}

function projectRow(row: Row, columns: string): Row {
  if (!columns || columns === '*') return { ...row };
  const fields = columns
    .split(',')
    .map((field) => field.trim())
    .filter(Boolean);
  const result: Row = {};
  for (const field of fields) result[field] = row[field] ?? null;
  return result;
}

function compareValues(a: any, b: any): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return -1;
  if (b === null || b === undefined) return 1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

class LocalQuery implements PromiseLike<QueryResult> {
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private columns = '*';
  private filters: Filter[] = [];
  private orders: { column: string; ascending: boolean }[] = [];
  private max: number | null = null;
  private payload: Row | Row[] | null = null;
  private singleMode: 'none' | 'single' | 'maybe' = 'none';

  constructor(private table: string) {}

  select(columns = '*') {
    this.columns = columns;
    return this;
  }

  insert(values: Row | Row[]) {
    this.op = 'insert';
    this.payload = values;
    return this;
  }

  update(values: Row) {
    this.op = 'update';
    this.payload = values;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(column: string, value: any) {
    this.filters.push({ column, value });
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orders.push({ column, ascending: options?.ascending !== false });
    return this;
  }

  limit(count: number) {
    this.max = count;
    return this;
  }

  single() {
    this.singleMode = 'single';
    return this.run();
  }

  maybeSingle() {
    this.singleMode = 'maybe';
    return this.run();
  }

  then<TResult1 = QueryResult, TResult2 = never>(
    onfulfilled?: ((value: QueryResult) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.run().then(onfulfilled, onrejected);
  }

  private matches(row: Row): boolean {
    return this.filters.every((filter) => row[filter.column] === filter.value);
  }

  private shape(rows: Row[]): QueryResult {
    if (this.singleMode === 'single') {
      if (rows.length === 0) {
        return { data: null, error: { message: 'No matching record was found on this device.' } };
      }
      return { data: projectRow(rows[0], this.columns), error: null };
    }
    if (this.singleMode === 'maybe') {
      return { data: rows.length ? projectRow(rows[0], this.columns) : null, error: null };
    }
    return { data: rows.map((row) => projectRow(row, this.columns)), error: null };
  }

  private async run(): Promise<QueryResult> {
    try {
      const data = readData();
      const table = data[this.table] ?? [];

      if (this.op === 'insert') {
        const values = Array.isArray(this.payload) ? this.payload : this.payload ? [this.payload] : [];
        if (values.length === 0) {
          return { data: this.singleMode === 'none' ? [] : null, error: null };
        }
        const userId = currentAccount()?.id ?? null;
        const inserted = values.map((value) => {
          const row: Row = { ...value };
          if (!row.id) row.id = uuid();
          if (!row.created_at) row.created_at = nowIso();
          if (userId && row.user_id === undefined) row.user_id = userId;
          return row;
        });
        data[this.table] = [...table, ...inserted];
        writeData(data);
        return this.shape(inserted);
      }

      const matching = table.filter((row) => this.matches(row));

      if (this.op === 'update') {
        const patch: Row = { ...(this.payload as Row) };
        const updated: Row[] = [];
        data[this.table] = table.map((row) => {
          if (!this.matches(row)) return row;
          const next = { ...row, ...patch };
          if ('updated_at' in row) next.updated_at = nowIso();
          updated.push(next);
          return next;
        });
        writeData(data);
        return this.shape(updated);
      }

      if (this.op === 'delete') {
        data[this.table] = table.filter((row) => !this.matches(row));
        writeData(data);
        return { data: null, error: null };
      }

      const sorted = [...matching];
      if (this.orders.length) {
        sorted.sort((a, b) => {
          for (const order of this.orders) {
            const result = compareValues(a[order.column], b[order.column]);
            if (result !== 0) return order.ascending ? result : -result;
          }
          return 0;
        });
      }
      const limited = this.max === null ? sorted : sorted.slice(0, this.max);
      return this.shape(limited);
    } catch (err) {
      return { data: null, error: { message: errorMessage(err) } };
    }
  }
}

/* ---------------------------------------------------------------- accounts */

interface LocalAccount {
  id: string;
  email: string;
  password_hash: string;
  created_at: string;
}

function readAccounts(): LocalAccount[] {
  const raw = readKey(ACCOUNTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as LocalAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts: LocalAccount[]) {
  writeKey(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function currentAccount(): LocalAccount | null {
  const id = readKey(SESSION_KEY);
  if (!id) return null;
  return readAccounts().find((account) => account.id === id) ?? null;
}

async function hashPassword(email: string, password: string): Promise<string> {
  const input = `roomrevive:${email.toLowerCase()}:${password}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 5381;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 33) ^ input.charCodeAt(index);
  }
  return `fallback-${(hash >>> 0).toString(16)}`;
}

function buildSession(account: LocalAccount): any {
  return {
    access_token: `local-${account.id}`,
    token_type: 'bearer',
    expires_in: 60 * 60 * 24 * 365,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
    refresh_token: `local-refresh-${account.id}`,
    user: {
      id: account.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: account.email,
      email_confirmed_at: account.created_at,
      confirmed_at: account.created_at,
      last_sign_in_at: nowIso(),
      created_at: account.created_at,
      updated_at: nowIso(),
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      identities: [],
    },
  };
}

type AuthListener = (event: string, session: any) => void;
const authListeners = new Set<AuthListener>();

function notifyAuth(event: string, session: any) {
  authListeners.forEach((listener) => {
    try {
      listener(event, session);
    } catch {
      /* listener errors must not break auth */
    }
  });
}

function sessionNow(): any | null {
  const account = currentAccount();
  return account ? buildSession(account) : null;
}

/* ------------------------------------------------------------------- files */

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryFiles = new Map<string, Blob>();
const objectUrls = new Map<string, string>();

function openFileDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(FILE_DB, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(FILE_STORE)) db.createObjectStore(FILE_STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

async function putFile(path: string, blob: Blob) {
  const db = await openFileDb();
  if (!db) {
    memoryFiles.set(path, blob);
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(FILE_STORE, 'readwrite');
    tx.objectStore(FILE_STORE).put(blob, path);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not store the photo on this device.'));
  });
}

async function getFile(path: string): Promise<Blob | null> {
  const db = await openFileDb();
  if (!db) return memoryFiles.get(path) ?? null;
  return new Promise((resolve) => {
    const tx = db.transaction(FILE_STORE, 'readonly');
    const request = tx.objectStore(FILE_STORE).get(path);
    request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
    request.onerror = () => resolve(null);
  });
}

async function deleteFile(path: string) {
  const cached = objectUrls.get(path);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrls.delete(path);
  }
  const db = await openFileDb();
  if (!db) {
    memoryFiles.delete(path);
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(FILE_STORE, 'readwrite');
    tx.objectStore(FILE_STORE).delete(path);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

/* ------------------------------------------------------------------ client */

export function createLocalClient() {
  return {
    from(table: string) {
      return new LocalQuery(table);
    },
    storage: {
      from(_bucket: string) {
        return {
          async upload(path: string, file: File | Blob) {
            try {
              await putFile(path, file);
              return { data: { path }, error: null };
            } catch (err) {
              return { data: null, error: { message: errorMessage(err) } };
            }
          },
          async remove(paths: string[]) {
            try {
              for (const path of paths) await deleteFile(path);
              return { data: paths.map((path) => ({ name: path })), error: null };
            } catch (err) {
              return { data: null, error: { message: errorMessage(err) } };
            }
          },
          async createSignedUrl(path: string) {
            try {
              const cached = objectUrls.get(path);
              if (cached) return { data: { signedUrl: cached }, error: null };
              const blob = await getFile(path);
              if (!blob) {
                return { data: null, error: { message: 'That photo is no longer stored on this device.' } };
              }
              const url = URL.createObjectURL(blob);
              objectUrls.set(path, url);
              return { data: { signedUrl: url }, error: null };
            } catch (err) {
              return { data: null, error: { message: errorMessage(err) } };
            }
          },
          getPublicUrl(path: string) {
            return { data: { publicUrl: objectUrls.get(path) ?? '' } };
          },
        };
      },
    },
    auth: {
      async getSession() {
        return { data: { session: sessionNow() }, error: null };
      },
      onAuthStateChange(callback: AuthListener) {
        authListeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe() {
                authListeners.delete(callback);
              },
            },
          },
        };
      },
      async signUp({ email, password }: { email: string; password: string }) {
        const normalised = email.trim().toLowerCase();
        const accounts = readAccounts();
        if (accounts.some((account) => account.email === normalised)) {
          return { data: { user: null, session: null }, error: { message: 'User already registered' } };
        }
        const account: LocalAccount = {
          id: uuid(),
          email: normalised,
          password_hash: await hashPassword(normalised, password),
          created_at: nowIso(),
        };
        writeAccounts([...accounts, account]);
        writeKey(SESSION_KEY, account.id);
        const session = buildSession(account);
        notifyAuth('SIGNED_IN', session);
        return { data: { user: session.user, session }, error: null };
      },
      async signInWithPassword({ email, password }: { email: string; password: string }) {
        const normalised = email.trim().toLowerCase();
        const account = readAccounts().find((item) => item.email === normalised);
        const hash = await hashPassword(normalised, password);
        if (!account || account.password_hash !== hash) {
          return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
        }
        writeKey(SESSION_KEY, account.id);
        const session = buildSession(account);
        notifyAuth('SIGNED_IN', session);
        return { data: { user: session.user, session }, error: null };
      },
      async signOut() {
        removeKey(SESSION_KEY);
        notifyAuth('SIGNED_OUT', null);
        return { error: null };
      },
    },
  };
}

/** Wipe every record, photo and account stored on this device. */
export function clearLocalData() {
  removeKey(DATA_KEY);
  removeKey(ACCOUNTS_KEY);
  removeKey(SESSION_KEY);
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls.clear();
  memoryFiles.clear();
  void openFileDb().then(async (db) => {
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(FILE_STORE, 'readwrite');
      tx.objectStore(FILE_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  });
}
