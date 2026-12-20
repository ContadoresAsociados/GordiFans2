"use client";

import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { collection, doc, onSnapshot, orderBy, query, getDoc } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";

import { auth, db } from "@/lib/firebaseClient";

type PendingPost = {
  id: string;
  caption?: string;
  content?: string;
  authorName?: string;
  userName?: string;
  userFoto?: string;
  imagen?: string;
  tipo?: string;
  marca?: string;
  creadoEn?: string;
  createdAt?: string;
  estado?: string;
  status?: string;
};

type AuditEntry = {
  id: string;
  postId?: string;
  decision?: string;
  status?: string;
  reason?: string;
  userId?: string;
  createdAt?: string;
};

type StatusFilter = "all" | "pending" | "approved" | "rejected";
type TypeFilter = "all" | "public" | "brand" | "exclusive";

const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const ADMIN_EMAILS = new Set(["admin@gordifans.com", "gordifans.admin@gmail.com"]);

const normalizeReviewStatus = (post: Record<string, any>) => {
  const value = String(post?.status ?? post?.estado ?? "").trim().toLowerCase();
  if (["pending_review", "pending", "pendiente_aprobacion", "pendiente"].includes(value)) return "pending";
  if (["approved", "aprobado", "published", "publicado", "publish"].includes(value)) return "approved";
  if (["rejected", "rechazada", "denied", "rejected_by_admin"].includes(value)) return "rejected";
  return "pending";
};

const normalizePostType = (post: Record<string, any>) => {
  const value = String(post?.tipo ?? post?.type ?? "").trim().toLowerCase();
  if (value === "marca" || value === "brand") return "brand";
  if (value === "pagina" || value === "exclusive") return "exclusive";
  return "public";
};

export default function ModerationPage() {
  const [posts, setPosts] = useState<PendingPost[]>([]);
  const [auditEntries, setAuditEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [creatorFilter, setCreatorFilter] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showFullHistory, setShowFullHistory] = useState(false);
  const [historyRange, setHistoryRange] = useState<"all" | "7d" | "30d" | "90d">("all");
  const [selectedDetailId, setSelectedDetailId] = useState<string | null>(null);
  const [advancedFilter, setAdvancedFilter] = useState<"all" | "brand" | "exclusive" | "public">("all");

  const isPendingPost = (post: Record<string, any>) => normalizeReviewStatus(post) === "pending";

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setAuthLoading(true);
      setAuthError(null);

      if (!currentUser) {
        setUser(null);
        setIsAdmin(false);
        setAuthLoading(false);
        return;
      }

      try {
        const tokenResult = await currentUser.getIdTokenResult();
        const customClaims = tokenResult.claims || {};
        const profileRef = doc(db, "usuarios", currentUser.uid);
        const profileSnap = await getDoc(profileRef);
        const profile = profileSnap.exists() ? profileSnap.data() : {};
        const role = String(profile?.tipoUsuario || profile?.userType || profile?.role || "").toLowerCase();
        const email = (currentUser.email || "").toLowerCase();
        const roles = Array.isArray(profile?.roles) ? profile.roles : [];
        const backendRole = roles.map((item: any) => String(item || "").toLowerCase());
        const superAdminClaim = Boolean(customClaims.admin || customClaims.isAdmin || customClaims.superadmin || customClaims.moderator);
        const isAdminProfile = [role, ...backendRole].some((value) => ["admin", "moderador", "moderator"].includes(String(value || "")));
        const isAdminFlag = Boolean(profile?.isAdmin || profile?.esAdmin || profile?.admin);
        const allowed = superAdminClaim || isAdminProfile || isAdminFlag || role === "admin" || ADMIN_EMAILS.has(email);
        setUser(currentUser);
        setIsAdmin(allowed);
      } catch (error) {
        console.error(error);
        setUser(currentUser);
        setIsAdmin(false);
        setAuthError("No pudimos verificar tus permisos de administrador.");
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !isAdmin) {
      setPosts([]);
      setAuditEntries([]);
      setLoading(false);
      return;
    }

    const q = query(collection(db, "posts"), orderBy("creadoEn", "desc"));
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const allPosts = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as PendingPost[];
        const ordered = allPosts.filter((post) => {
          const record = post as Record<string, any>;
          return isPendingPost(record) || normalizeReviewStatus(record) === "approved" || normalizeReviewStatus(record) === "rejected";
        });
        setPosts(ordered);
        setLoading(false);
      },
      (error) => {
        console.error(error);
        setPosts([]);
        setLoading(false);
      }
    );

    const auditQuery = query(collection(db, "moderationAudit"), orderBy("createdAt", "desc"));
    const auditUnsub = onSnapshot(
      auditQuery,
      (snapshot) => {
        const entries = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })) as AuditEntry[];
        setAuditEntries(entries);
      },
      (error) => {
        console.error(error);
        setAuditEntries([]);
      }
    );

    return () => {
      unsub();
      auditUnsub();
    };
  }, [user, isAdmin]);

  const handleDecision = async (id: string, decision: "approve" | "reject") => {
    setBusyId(id);
    try {
      const reason = window.prompt(
        decision === "approve" ? "Añade una nota opcional para la aprobación:" : "Indica el motivo del rechazo:",
        decision === "approve" ? "Aprobación manual" : "No cumple las normas"
      ) || (decision === "approve" ? "Aprobación manual" : "No cumple las normas");

      const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(id)}/moderation`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, userId: user?.uid || "admin", reason }),
      });

      if (!res.ok) {
        throw new Error("Decision failed");
      }

      setPosts((current) => current.filter((post) => post.id !== id));
    } catch (error) {
      console.error(error);
      alert("No se pudo guardar la decisión de moderación.");
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkDecision = async (decision: "approve" | "reject") => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);

    try {
      const reason = decision === "approve" ? "Aprobación masiva" : "Rechazo masivo";
      const queue = [...selectedIds];

      await Promise.all(
        queue.map(async (id) => {
          const res = await fetch(`${baseUrl}/posts/${encodeURIComponent(id)}/moderation`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ decision, userId: user?.uid || "admin", reason }),
          });

          if (!res.ok) {
            throw new Error(`Bulk decision failed for ${id}`);
          }
        })
      );

      setPosts((current) => current.filter((post) => !queue.includes(post.id)));
      setSelectedIds([]);
    } catch (error) {
      console.error(error);
      alert("No se pudo completar la acción masiva.");
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const handleGoogleSignIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error(error);
      setAuthError("No se pudo iniciar sesión con Google.");
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUser(null);
    setIsAdmin(false);
    setPosts([]);
  };

  const filteredPosts = posts.filter((post) => {
    const record = post as Record<string, any>;
    const status = normalizeReviewStatus(record);
    const typeValue = normalizePostType(record);
    const matchesStatus = statusFilter === "all" ? true : status === statusFilter;
    const matchesType = typeFilter === "all" ? true : typeValue === typeFilter;
    const matchesAdvancedType = advancedFilter === "all" ? true : typeValue === advancedFilter;
    const creator = post.authorName || post.userName || "Autor desconocido";
    const matchesCreator = creatorFilter === "all" || creator === creatorFilter;
    const query = searchTerm.trim().toLowerCase();
    const matchesSearch = !query || [creator, post.caption, post.content, post.marca, post.tipo].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
    return matchesStatus && matchesType && matchesAdvancedType && matchesCreator && matchesSearch;
  });

  const creatorOptions = Array.from(new Set(posts.map((post) => post.authorName || post.userName || "Autor desconocido"))).sort();
  const selectedDetailPost = filteredPosts.find((post) => post.id === selectedDetailId) || filteredPosts[0] || null;

  const groupedPosts = filteredPosts.reduce<Record<string, PendingPost[]>>((acc, post) => {
    const key = post.authorName || post.userName || "Autor desconocido";
    acc[key] = acc[key] ? [...acc[key], post] : [post];
    return acc;
  }, {});

  const summary = {
    total: filteredPosts.length,
    publicas: filteredPosts.filter((post) => normalizePostType(post as Record<string, any>) === "public").length,
    marcas: filteredPosts.filter((post) => normalizePostType(post as Record<string, any>) === "brand").length,
    exclusivas: filteredPosts.filter((post) => normalizePostType(post as Record<string, any>) === "exclusive").length,
  };

  const formatDate = (value?: string) => {
    if (!value) return "Sin fecha";
    try {
      return new Date(value).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "short" });
    } catch {
      return value;
    }
  };

  const exportAuditCsv = () => {
    if (!auditEntries.length) return;

    const headers = ["id", "postId", "decision", "status", "reason", "userId", "createdAt"];
    const rows = auditEntries.map((entry) => [
      entry.id || "",
      entry.postId || "",
      entry.decision || "",
      entry.status || "",
      entry.reason || "",
      entry.userId || "",
      entry.createdAt || "",
    ]);

    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "moderation-audit.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const visibleAuditEntries = showFullHistory ? auditEntries : auditEntries.slice(0, 8);

  const filteredAuditEntries = useMemo(() => {
    const now = Date.now();
    return visibleAuditEntries.filter((entry) => {
      if (!entry.createdAt) return historyRange === "all";

      const ageDays = (now - new Date(entry.createdAt).getTime()) / (1000 * 60 * 60 * 24);
      const rangeDays = historyRange === "all" ? Number.MAX_SAFE_INTEGER : historyRange === "7d" ? 7 : historyRange === "30d" ? 30 : 90;
      return ageDays <= rangeDays;
    });
  }, [historyRange, visibleAuditEntries]);

  if (authLoading) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white p-6">
        <div className="mx-auto max-w-xl rounded border border-white/10 bg-white/5 p-8 text-center text-zinc-300">Verificando permisos...</div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white p-6">
        <div className="mx-auto max-w-xl rounded border border-white/10 bg-white/5 p-8 text-center">
          <p className="mb-4 text-sm uppercase tracking-[0.2em] text-violet-300">Admin</p>
          <h1 className="mb-4 text-3xl font-bold">Acceso restringido</h1>
          <p className="mb-6 text-zinc-300">Inicia sesión con una cuenta autorizada para moderar contenido.</p>
          <button onClick={handleGoogleSignIn} className="rounded bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-500">
            Iniciar sesión con Google
          </button>
          {authError && <p className="mt-4 text-sm text-rose-300">{authError}</p>}
        </div>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-zinc-950 text-white p-6">
        <div className="mx-auto max-w-xl rounded border border-rose-500/30 bg-rose-500/10 p-8 text-center">
          <p className="mb-2 text-sm uppercase tracking-[0.2em] text-rose-200">Sin permiso</p>
          <h1 className="mb-4 text-3xl font-bold">No tienes acceso de admin</h1>
          <p className="mb-6 text-rose-100">La cuenta {user.email} no está autorizada para moderación.</p>
          <div className="flex justify-center gap-3">
            <button onClick={handleSignOut} className="rounded bg-zinc-800 px-4 py-2 hover:bg-zinc-700">Cerrar sesión</button>
            <a href="/" className="rounded bg-white/10 px-4 py-2 hover:bg-white/15">Volver al feed</a>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-white p-6">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-violet-300">Admin</p>
            <h1 className="text-3xl font-bold">Moderación de publicaciones</h1>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-violet-500/15 px-3 py-1 text-sm text-violet-200">{user.email}</span>
            <button onClick={handleSignOut} className="rounded bg-white/10 px-4 py-2 text-sm hover:bg-white/15">Cerrar sesión</button>
            <a href="/" className="rounded bg-white/10 px-4 py-2 text-sm hover:bg-white/15">Volver al feed</a>
          </div>
        </div>

        {loading ? (
          <div className="rounded border border-white/10 bg-white/5 p-8 text-center text-zinc-300">Cargando publicaciones pendientes...</div>
        ) : posts.length === 0 ? (
          <div className="rounded border border-emerald-500/30 bg-emerald-500/10 p-8 text-center text-emerald-200">
            No hay publicaciones pendientes de aprobación.
          </div>
        ) : (
          <>
            <div className="mb-6 rounded-2xl border border-white/10 bg-white/5 p-4">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-violet-500/15 px-3 py-1 text-sm text-violet-200">{selectedIds.length} seleccionados</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(filteredPosts.map((post) => post.id))}
                    className="rounded border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800"
                  >
                    Seleccionar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="rounded border border-white/10 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800"
                  >
                    Limpiar
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleBulkDecision("approve")}
                    disabled={bulkBusy || selectedIds.length === 0}
                    className="rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {bulkBusy ? "Procesando..." : "Aprobar seleccionados"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkDecision("reject")}
                    disabled={bulkBusy || selectedIds.length === 0}
                    className="rounded bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Rechazar seleccionados
                  </button>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
                <label className="text-sm text-zinc-300">
                  <span className="mb-2 block">Buscar</span>
                  <input
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Autor, texto o marca"
                    className="w-full rounded border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none ring-0 placeholder:text-zinc-500"
                  />
                </label>

                <label className="text-sm text-zinc-300">
                  <span className="mb-2 block">Estado</span>
                  <select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                    className="w-full rounded border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none"
                  >
                    <option value="all">Todos</option>
                    <option value="pending">Pendientes</option>
                    <option value="approved">Aprobados</option>
                    <option value="rejected">Rechazados</option>
                  </select>
                </label>

                <label className="text-sm text-zinc-300">
                  <span className="mb-2 block">Tipo</span>
                  <select
                    value={typeFilter}
                    onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
                    className="w-full rounded border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none"
                  >
                    <option value="all">Todos</option>
                    <option value="public">Público</option>
                    <option value="brand">Marca</option>
                    <option value="exclusive">Exclusiva</option>
                  </select>
                </label>

                <label className="text-sm text-zinc-300">
                  <span className="mb-2 block">Vista</span>
                  <select
                    value={advancedFilter}
                    onChange={(event) => setAdvancedFilter(event.target.value as "all" | "brand" | "exclusive" | "public")}
                    className="w-full rounded border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none"
                  >
                    <option value="all">Todas</option>
                    <option value="public">Público</option>
                    <option value="brand">Marca</option>
                    <option value="exclusive">Exclusiva</option>
                  </select>
                </label>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <label className="text-sm text-zinc-300">
                  <span className="mr-2">Creador</span>
                  <select
                    value={creatorFilter}
                    onChange={(event) => setCreatorFilter(event.target.value)}
                    className="rounded border border-white/10 bg-zinc-900 px-3 py-2 text-white outline-none"
                  >
                    <option value="all">Todos</option>
                    {creatorOptions.map((creator) => (
                      <option key={creator} value={creator}>{creator}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="mb-6 grid gap-4 md:grid-cols-4">
              <div className="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-4">
                <p className="text-sm text-violet-200">Visibles</p>
                <p className="mt-2 text-3xl font-bold text-white">{summary.total}</p>
              </div>
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
                <p className="text-sm text-emerald-200">Públicas</p>
                <p className="mt-2 text-3xl font-bold text-white">{summary.publicas}</p>
              </div>
              <div className="rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4">
                <p className="text-sm text-amber-200">Marca</p>
                <p className="mt-2 text-3xl font-bold text-white">{summary.marcas}</p>
              </div>
              <div className="rounded-2xl border border-cyan-400/30 bg-cyan-500/10 p-4">
                <p className="text-sm text-cyan-200">Exclusivas</p>
                <p className="mt-2 text-3xl font-bold text-white">{summary.exclusivas}</p>
              </div>
            </div>

            <aside className="mb-6 rounded-2xl border border-white/10 bg-zinc-950/60 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-white">Historial reciente</h2>
                <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-xs text-violet-200">{auditEntries.length}</span>
              </div>

              {auditEntries.length === 0 ? (
                <p className="text-sm text-zinc-400">Todavía no hay decisiones registradas.</p>
              ) : (
                <>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowFullHistory((current) => !current)}
                      className="rounded border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
                    >
                      {showFullHistory ? "Mostrar recientes" : "Ver historial completo"}
                    </button>
                    <button
                      type="button"
                      onClick={exportAuditCsv}
                      className="rounded border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 hover:bg-emerald-500/15"
                    >
                      Exportar CSV
                    </button>
                    <select
                      value={historyRange}
                      onChange={(event) => setHistoryRange(event.target.value as "all" | "7d" | "30d" | "90d")}
                      className="rounded border border-white/10 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 outline-none"
                    >
                      <option value="all">Todo</option>
                      <option value="7d">Últimos 7 días</option>
                      <option value="30d">Últimos 30 días</option>
                      <option value="90d">Últimos 90 días</option>
                    </select>
                  </div>

                  <div className="overflow-hidden rounded-lg border border-white/10">
                    <table className="w-full border-collapse text-left text-sm text-zinc-200">
                      <thead className="bg-zinc-900/80 text-xs uppercase tracking-wide text-zinc-400">
                        <tr>
                          <th className="px-3 py-2">Fecha</th>
                          <th className="px-3 py-2">Post</th>
                          <th className="px-3 py-2">Decisión</th>
                          <th className="px-3 py-2">Motivo</th>
                          <th className="px-3 py-2">Usuario</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAuditEntries.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-3 py-4 text-center text-zinc-400">
                              No hay decisiones en este rango.
                            </td>
                          </tr>
                        ) : (
                          filteredAuditEntries.map((entry) => (
                            <tr key={entry.id} className="border-t border-white/10 bg-white/5">
                              <td className="px-3 py-2 text-zinc-300">{entry.createdAt ? formatDate(entry.createdAt) : "Sin fecha"}</td>
                              <td className="px-3 py-2 text-zinc-200">{entry.postId || "desconocido"}</td>
                              <td className="px-3 py-2">
                                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${entry.decision === "approve" ? "bg-emerald-500/15 text-emerald-200" : "bg-rose-500/15 text-rose-200"}`}>
                                  {entry.decision === "approve" ? "Aprobado" : "Rechazado"}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-zinc-300">{entry.reason || "Sin motivo"}</td>
                              <td className="px-3 py-2 text-zinc-300">{entry.userId || "admin"}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </aside>

            {selectedDetailPost && (
              <aside className="mb-6 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-white">Detalle de publicación</h2>
                  <button
                    type="button"
                    onClick={() => setSelectedDetailId(null)}
                    className="rounded border border-white/10 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
                  >
                    Ocultar
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-[220px_1fr]">
                  <div className="h-40 overflow-hidden rounded-lg bg-zinc-900">
                    {selectedDetailPost.imagen ? (
                      <img src={selectedDetailPost.imagen} alt={selectedDetailPost.caption || "Detalle del post"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-zinc-500">Sin imagen</div>
                    )}
                  </div>

                  <div>
                    <div className="mb-2 flex flex-wrap gap-2">
                      <span className="rounded-full border border-violet-400/40 bg-violet-500/10 px-2 py-1 text-xs text-violet-200">
                        {selectedDetailPost.tipo === "pagina" ? "Página exclusiva" : selectedDetailPost.tipo === "marca" ? "Marca / patrocinado" : "Público"}
                      </span>
                      {selectedDetailPost.marca && <span className="rounded-full bg-amber-500/15 px-2 py-1 text-xs text-amber-200">{selectedDetailPost.marca}</span>}
                    </div>
                    <p className="mb-2 text-sm text-zinc-300">{selectedDetailPost.authorName || selectedDetailPost.userName || "Autor desconocido"}</p>
                    <p className="mb-3 text-zinc-100">{selectedDetailPost.caption || selectedDetailPost.content || "Sin descripción"}</p>
                    <div className="flex gap-2">
                      <button onClick={() => handleDecision(selectedDetailPost.id, "approve")} className="rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500">Aprobar</button>
                      <button onClick={() => handleDecision(selectedDetailPost.id, "reject")} className="rounded bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500">Rechazar</button>
                    </div>
                  </div>
                </div>
              </aside>
            )}

            <div className="space-y-6">
              {Object.entries(groupedPosts).map(([creator, creatorPosts]) => (
                <section key={creator} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">Creador</p>
                      <h2 className="text-xl font-semibold text-white">{creator}</h2>
                    </div>
                    <span className="rounded-full bg-violet-500/15 px-3 py-1 text-sm text-violet-200">{creatorPosts.length} pendientes</span>
                  </div>

                  <div className="grid gap-4">
                    {creatorPosts.map((post) => (
                      <article key={post.id} className="rounded-xl border border-white/10 bg-zinc-950/40 p-4 shadow-md">
                        <div className="mb-3 flex items-center justify-between">
                          <label className="flex items-center gap-2 text-sm text-zinc-300">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(post.id)}
                              onChange={() => toggleSelect(post.id)}
                              className="h-4 w-4 accent-violet-500"
                            />
                            Seleccionar
                          </label>
                          <button
                            type="button"
                            onClick={() => setSelectedDetailId(post.id)}
                            className="rounded border border-violet-400/40 bg-violet-500/10 px-3 py-1.5 text-sm text-violet-200 hover:bg-violet-500/15"
                          >
                            Ver detalle
                          </button>
                        </div>

                        <div className="flex flex-col gap-4 md:flex-row">
                          <div className="h-28 w-full overflow-hidden rounded-lg bg-zinc-900 md:w-40">
                            {post.imagen ? (
                              <img src={post.imagen} alt={post.caption || "Post pending"} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full items-center justify-center text-zinc-500">Sin imagen</div>
                            )}
                          </div>

                          <div className="flex-1">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-violet-400/40 bg-violet-500/10 px-2 py-1 text-xs text-violet-200">
                                {post.tipo === "pagina" ? "Página exclusiva" : post.tipo === "marca" ? "Marca / patrocinado" : "Público"}
                              </span>
                              {post.marca && <span className="rounded-full bg-amber-500/15 px-2 py-1 text-xs text-amber-200">{post.marca}</span>}
                            </div>

                            <p className="mb-2 text-sm text-zinc-300">{formatDate(post.creadoEn || post.createdAt)}</p>
                            <p className="mb-4 text-zinc-100">{post.caption || post.content || "Sin descripción"}</p>

                            <div className="flex flex-wrap gap-3">
                              <button
                                onClick={() => handleDecision(post.id, "approve")}
                                disabled={busyId === post.id}
                                className="rounded bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                {busyId === post.id ? "Procesando..." : "Aprobar"}
                              </button>
                              <button
                                onClick={() => handleDecision(post.id, "reject")}
                                disabled={busyId === post.id}
                                className="rounded bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                              >
                                Rechazar
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
