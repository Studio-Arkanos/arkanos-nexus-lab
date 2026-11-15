/**
 * @nexus-lab/one-id-client — client Arkanos ONE ID / Nexus Lab.
 *
 * Principes (phase 3 ONE ID) :
 * - l'identité est `auth.users.id` du projet Supabase Arkanos ; ce client ne
 *   parle qu'à Supabase Auth (e-mail/mot de passe) et aux RPC publiques
 *   `one_id_*` / `nexus_*` — jamais aux tables des schémas non exposés ;
 * - aucune dépendance d'exécution : `fetch` est injectable (tests, environnements) ;
 * - la session est conservée via un `TokenStore` injectable (défaut : mémoire).
 *   L'application décide où la stocker ; le client ne touche ni au réseau ni
 *   au stockage au chargement du module.
 */

export interface OneIdSession {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // horodatage ms
  userId: string;
  email: string | null;
}

export interface TokenStore {
  get(): OneIdSession | null;
  set(session: OneIdSession | null): void;
}

export function memoryTokenStore(): TokenStore {
  let current: OneIdSession | null = null;
  return {
    get: () => current,
    set: (s) => {
      current = s;
    },
  };
}

export type OneIdErrorCode =
  | "not_authenticated"
  | "invalid_credentials"
  | "network"
  | "server"
  | "no_access"
  | "conflict"
  | string;

export class OneIdError extends Error {
  readonly code: OneIdErrorCode;
  readonly status: number | null;
  constructor(code: OneIdErrorCode, message: string, status: number | null = null) {
    super(message);
    this.name = "OneIdError";
    this.code = code;
    this.status = status;
  }
}

/** Forme commune des réponses RPC ONE ID / Nexus : `{ ok, data, error }`. */
export interface RpcEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
}

export interface OneIdAppAccess {
  slug: string;
  role: string;
  status: string;
}

export interface OneIdMe {
  user_id: string;
  email: string | null;
  display_name: string | null;
  status: string;
  apps: OneIdAppAccess[];
  [key: string]: unknown;
}

export interface NexusProjectRecord {
  id: string;
  title: string;
  payload: Record<string, unknown>;
  client_updated_at: string;
  updated_at: string;
}

export interface NexusSyncResult {
  result: "created" | "synced" | "conflict";
  id?: string;
  server_client_updated_at?: string;
}

export interface OneIdClientOptions {
  /** URL du projet Supabase, ex. https://xxxx.supabase.co */
  supabaseUrl: string;
  /** Clé publishable (anon) du projet — jamais de clé secrète. */
  anonKey: string;
  fetchFn?: typeof fetch;
  tokenStore?: TokenStore;
  /** URL de redirection après confirmation d'e-mail (optionnel). */
  emailRedirectTo?: string;
}

interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: { id: string; email?: string | null };
}

export class OneIdClient {
  private readonly base: string;
  private readonly anonKey: string;
  private readonly fetchFn: typeof fetch;
  private readonly store: TokenStore;
  private readonly emailRedirectTo?: string;

  constructor(options: OneIdClientOptions) {
    this.base = options.supabaseUrl.replace(/\/+$/, "");
    this.anonKey = options.anonKey;
    this.fetchFn = options.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
    this.store = options.tokenStore ?? memoryTokenStore();
    this.emailRedirectTo = options.emailRedirectTo;
  }

  get session(): OneIdSession | null {
    return this.store.get();
  }

  private async request(path: string, init: RequestInit, auth: "anon" | "user"): Promise<unknown> {
    const session = this.store.get();
    const headers = new Headers(init.headers);
    headers.set("apikey", this.anonKey);
    headers.set("Content-Type", "application/json");
    if (auth === "user") {
      if (!session) throw new OneIdError("not_authenticated", "Aucune session active.");
      headers.set("Authorization", `Bearer ${session.accessToken}`);
    } else {
      headers.set("Authorization", `Bearer ${this.anonKey}`);
    }
    let res: Response;
    try {
      res = await this.fetchFn(`${this.base}${path}`, { ...init, headers });
    } catch {
      throw new OneIdError("network", "Réseau injoignable.");
    }
    const text = await res.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
    }
    if (!res.ok) {
      const b = (body ?? {}) as { msg?: string; message?: string; error_description?: string; code?: string };
      const message = b.error_description ?? b.msg ?? b.message ?? `Erreur ${res.status}`;
      const code = res.status === 400 && /invalid/i.test(message) ? "invalid_credentials" : (b.code ?? "server");
      throw new OneIdError(code, message, res.status);
    }
    return body;
  }

  private saveSession(body: AuthTokenResponse): OneIdSession {
    const session: OneIdSession = {
      accessToken: body.access_token,
      refreshToken: body.refresh_token,
      expiresAt: Date.now() + body.expires_in * 1000,
      userId: body.user.id,
      email: body.user.email ?? null,
    };
    this.store.set(session);
    return session;
  }

  async signIn(email: string, password: string): Promise<OneIdSession> {
    const body = (await this.request("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }, "anon")) as AuthTokenResponse;
    return this.saveSession(body);
  }

  async signUp(email: string, password: string): Promise<{ session: OneIdSession | null; needsConfirmation: boolean }> {
    const body = (await this.request("/auth/v1/signup", {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
        ...(this.emailRedirectTo ? { options: { email_redirect_to: this.emailRedirectTo } } : {}),
      }),
    }, "anon")) as Partial<AuthTokenResponse>;
    if (body && body.access_token && body.refresh_token && body.user) {
      return { session: this.saveSession(body as AuthTokenResponse), needsConfirmation: false };
    }
    return { session: null, needsConfirmation: true };
  }

  async refreshSession(): Promise<OneIdSession | null> {
    const session = this.store.get();
    if (!session) return null;
    try {
      const body = (await this.request("/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        body: JSON.stringify({ refresh_token: session.refreshToken }),
      }, "anon")) as AuthTokenResponse;
      return this.saveSession(body);
    } catch {
      this.store.set(null);
      return null;
    }
  }

  async signOut(): Promise<void> {
    const session = this.store.get();
    if (session) {
      try {
        await this.request("/auth/v1/logout", { method: "POST", body: "{}" }, "user");
      } catch {
        // La session locale est fermée quoi qu'il arrive.
      }
    }
    this.store.set(null);
  }

  /** Session valide ; rafraîchit si le jeton expire dans la minute. */
  async ensureSession(): Promise<OneIdSession | null> {
    const session = this.store.get();
    if (!session) return null;
    if (session.expiresAt - Date.now() > 60_000) return session;
    return this.refreshSession();
  }

  async rpc<T>(name: string, params: Record<string, unknown> = {}): Promise<T> {
    await this.ensureSession();
    const body = (await this.request(`/rest/v1/rpc/${name}`, {
      method: "POST",
      body: JSON.stringify(params),
    }, "user")) as RpcEnvelope<T>;
    if (!body || typeof body !== "object" || !("ok" in body)) {
      throw new OneIdError("server", "Réponse RPC inattendue.");
    }
    if (!body.ok) {
      throw new OneIdError(body.error?.code ?? "server", body.error?.message ?? "La fonction a refusé l'opération.");
    }
    return body.data as T;
  }

  /** Profil central ONE ID + accès par application. */
  me(): Promise<OneIdMe> {
    return this.rpc<OneIdMe>("one_id_me");
  }

  /** À appeler à la première utilisation : crée l'accès local (rôle par défaut de l'application). */
  touchApp(slug: string): Promise<OneIdAppAccess> {
    return this.rpc<OneIdAppAccess>("one_id_touch_app", { p_slug: slug });
  }

  listProjects(): Promise<NexusProjectRecord[]> {
    return this.rpc<NexusProjectRecord[]>("nexus_projects_list");
  }

  syncProject(id: string, payload: Record<string, unknown>, clientUpdatedAt: string): Promise<NexusSyncResult> {
    return this.rpc<NexusSyncResult>("nexus_project_sync", {
      p_id: id,
      p_payload: payload,
      p_client_updated_at: clientUpdatedAt,
    });
  }

  deleteProject(id: string): Promise<{ deleted: boolean }> {
    return this.rpc<{ deleted: boolean }>("nexus_project_delete", { p_id: id });
  }
}

export function createOneIdClient(options: OneIdClientOptions): OneIdClient {
  return new OneIdClient(options);
}
