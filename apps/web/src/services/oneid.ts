/**
 * ONE ID — intégration NEXUS LAB (phase 3).
 *
 * Local-first : ce module n'est sollicité qu'à la demande explicite de
 * l'utilisateur (connexion, synchronisation). Sans configuration
 * (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY absentes) ou sans compte,
 * l'application fonctionne intégralement hors ligne.
 *
 * Règles de synchronisation (explicite, jamais automatique) :
 * - un projet local sans propriétaire (ownerId null) est rattaché au compte
 *   lors de sa première synchronisation ;
 * - envoi : projet modifié depuis la dernière synchro → nexus_project_sync ;
 * - réception : projet distant absent localement → ajouté ; distant plus
 *   récent et local inchangé depuis la synchro → remplacé ;
 * - conflit (local ET distant modifiés) : la copie locale est conservée,
 *   rien n'est écrasé, le conflit est signalé dans le bilan.
 */
import { createOneIdClient, type OneIdClient, type OneIdSession, type TokenStore } from "@nexus-lab/one-id-client";
import { projectStore } from "@/storage/projects";
import type { Project } from "@/storage/db";

export const ONE_ID_APP_SLUG = "nexus_lab";
export const SESSION_KEY = "nexus-lab.oneid.session.v1";
export const PORTAL_SESSION_KEY = "sb-pjphcxjjgdtefnkodgdx-auth-token";

interface SupabasePortalSessionLike {
  access_token?: unknown;
  refresh_token?: unknown;
  expires_at?: unknown;
  expires_in?: unknown;
  user?: {
    id?: unknown;
    email?: unknown;
  } | null;
  currentSession?: SupabasePortalSessionLike | null;
}

function normalizeExpiresAtMs(expiresAt: unknown, expiresIn: unknown): number {
  if (typeof expiresAt === "number" && Number.isFinite(expiresAt) && expiresAt > 0) {
    // supabase-js stocke expires_at en secondes Unix ; OneIdSession attend des millisecondes.
    return expiresAt < 1e12 ? expiresAt * 1000 : expiresAt;
  }
  if (typeof expiresAt === "string" && expiresAt.trim()) {
    const parsedNum = Number(expiresAt);
    if (Number.isFinite(parsedNum) && parsedNum > 0) {
      return parsedNum < 1e12 ? parsedNum * 1000 : parsedNum;
    }
    const parsedDate = Date.parse(expiresAt);
    if (Number.isFinite(parsedDate)) return parsedDate;
  }
  if (typeof expiresIn === "number" && Number.isFinite(expiresIn) && expiresIn > 0) {
    return Date.now() + expiresIn * 1000;
  }
  return 0;
}

function readPortalSession(): OneIdSession | null {
  try {
    const raw = localStorage.getItem(PORTAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabasePortalSessionLike | null;
    if (!parsed || typeof parsed !== "object") return null;
    const candidate =
      parsed.currentSession && typeof parsed.currentSession === "object"
        ? parsed.currentSession
        : parsed;
    const accessToken = typeof candidate.access_token === "string" ? candidate.access_token : "";
    const refreshToken = typeof candidate.refresh_token === "string" ? candidate.refresh_token : "";
    const userId =
      candidate.user && typeof candidate.user === "object" && typeof candidate.user.id === "string"
        ? candidate.user.id
        : "";
    if (!accessToken || !refreshToken || !userId) return null;
    const email =
      candidate.user && typeof candidate.user === "object" && typeof candidate.user.email === "string"
        ? candidate.user.email
        : null;
    return {
      accessToken,
      refreshToken,
      expiresAt: normalizeExpiresAtMs(candidate.expires_at, candidate.expires_in),
      userId,
      email,
    };
  } catch {
    return null;
  }
}

export function localStorageTokenStore(): TokenStore {
  return {
    get(): OneIdSession | null {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<OneIdSession> | null;
          if (parsed && typeof parsed.accessToken === "string" && typeof parsed.userId === "string") {
            return parsed as OneIdSession;
          }
        }
      } catch {
        // Session locale illisible ou stockage indisponible : tentative de repli portail.
      }
      // Repli en lecture seule sur la session du portail Arkanos (même origine).
      return readPortalSession();
    },
    set(session: OneIdSession | null): void {
      try {
        if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        else localStorage.removeItem(SESSION_KEY);
      } catch {
        // Stockage indisponible (mode privé…) : la session reste en mémoire via le client.
      }
    },
  };
}

let client: OneIdClient | null = null;

export function isOneIdConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

export function getOneIdClient(): OneIdClient | null {
  if (!isOneIdConfigured()) return null;
  if (!client) {
    client = createOneIdClient({
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string,
      anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
      tokenStore: localStorageTokenStore(),
    });
  }
  return client;
}

export function projectToPayload(p: Project): Record<string, unknown> {
  return {
    id: p.id,
    schemaVersion: p.schemaVersion,
    title: p.title,
    description: p.description,
    notes: p.notes,
    items: p.items,
    archived: p.archived,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    log: p.log,
  };
}

export function projectFromPayload(payload: Record<string, unknown>, ownerId: string): Project | null {
  if (!payload || typeof payload !== "object") return null;
  const id = typeof payload.id === "string" ? payload.id : null;
  const title = typeof payload.title === "string" ? payload.title : null;
  if (!id || title === null) return null;
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id,
    ownerId,
    syncedClientUpdatedAt: typeof payload.updatedAt === "string" ? payload.updatedAt : null,
    title,
    description: typeof payload.description === "string" ? payload.description : "",
    notes: typeof payload.notes === "string" ? payload.notes : "",
    items: Array.isArray(payload.items) ? (payload.items as Project["items"]) : [],
    archived: payload.archived === true,
    createdAt: typeof payload.createdAt === "string" ? payload.createdAt : now,
    updatedAt: typeof payload.updatedAt === "string" ? payload.updatedAt : now,
    log: Array.isArray(payload.log) ? (payload.log as Project["log"]) : [],
  };
}

export interface SyncReport {
  pushed: number;
  pulled: number;
  conflicts: number;
  skippedOtherOwner: number;
}

/** Synchronisation complète et explicite des projets du compte connecté. */
export async function syncProjects(): Promise<SyncReport> {
  const c = getOneIdClient();
  if (!c) throw new Error("Synchronisation non configurée sur ce déploiement.");
  const session = await c.ensureSession();
  if (!session) throw new Error("Aucune session active.");
  await c.touchApp(ONE_ID_APP_SLUG); // première utilisation : accès `user`

  const report: SyncReport = { pushed: 0, pulled: 0, conflicts: 0, skippedOtherOwner: 0 };
  const local = await projectStore.list(true);
  const byId = new Map(local.map((p) => [p.id, p]));

  // 1) Envoi des projets locaux appartenant au compte (ou non rattachés).
  for (const p of local) {
    if (p.ownerId !== null && p.ownerId !== session.userId) {
      report.skippedOtherOwner++;
      continue;
    }
    if (p.syncedClientUpdatedAt !== null && p.updatedAt <= p.syncedClientUpdatedAt) continue; // inchangé
    const res = await c.syncProject(p.id, projectToPayload(p), p.updatedAt);
    if (res.result === "conflict") {
      report.conflicts++;
      continue; // copie locale conservée, rien n'est écrasé
    }
    await projectStore.markSynced(p.id, session.userId, p.updatedAt);
    report.pushed++;
  }

  // 2) Réception des projets distants.
  const remote = await c.listProjects();
  for (const r of remote) {
    const existing = byId.get(r.id);
    if (!existing) {
      const p = projectFromPayload(r.payload, session.userId);
      if (p) {
        p.syncedClientUpdatedAt = r.client_updated_at;
        await projectStore.upsertRemote(p);
        report.pulled++;
      }
      continue;
    }
    if (existing.ownerId !== null && existing.ownerId !== session.userId) {
      report.skippedOtherOwner++;
      continue;
    }
    const localDirty = existing.syncedClientUpdatedAt === null || existing.updatedAt > existing.syncedClientUpdatedAt;
    const remoteNewer = existing.syncedClientUpdatedAt === null || r.client_updated_at > existing.syncedClientUpdatedAt;
    if (remoteNewer && !localDirty) {
      const p = projectFromPayload(r.payload, session.userId);
      if (p) {
        p.syncedClientUpdatedAt = r.client_updated_at;
        await projectStore.upsertRemote(p);
        report.pulled++;
      }
    } else if (remoteNewer && localDirty) {
      report.conflicts++; // déjà compté à l'envoi si le serveur a répondu conflit ; jamais d'écrasement
    }
  }
  return report;
}
