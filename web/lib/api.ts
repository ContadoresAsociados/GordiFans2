export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

// Forma en que la web muestra un post, sin importar si lo creó la app o el backend.
export type Post = {
  id: string;
  userId?: string;
  author: string;
  handle?: string;
  authorPhoto?: string;
  text: string;
  image?: string | null;
  isVideo: boolean;
  isPremium: boolean;
  likes: number;
  createdAt?: string;
};

export type PublicProfile = {
  id: string;
  nombre?: string;
  nombreMarca?: string;
  bio?: string;
  link?: string;
  ubicacion?: string;
  fotoPerfil?: string;
  emoji?: string;
  seguidores?: number;
  posts?: number;
  isCreator?: boolean;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalizePost(raw: any): Post {
  return {
    id: String(raw.id),
    userId: raw.userId || raw.uid,
    author: raw.authorName || raw.userName || "GordiFans",
    handle: raw.userHandle || raw.authorHandle,
    authorPhoto: raw.userFoto || raw.authorPhoto || "",
    text: raw.caption || raw.content || "",
    image: raw.imagen || raw.mediaUrl || null,
    isVideo: Boolean(raw.esVideo || raw.mediaType === "video"),
    isPremium: Boolean(raw.isPremium || raw.tipo === "pagina" || raw.visibility === "premium"),
    likes: Number(raw.likes ?? raw.likesCount ?? 0),
    createdAt: raw.creadoEn || raw.createdAt,
  };
}

export async function fetchPosts(path: string): Promise<Post[]> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`fetch ${path} failed`);
  const data = await res.json();
  return Array.isArray(data) ? data.map(normalizePost) : [];
}

export function timeAgo(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const hours = Math.floor((Date.now() - date.getTime()) / 3_600_000);
  if (hours < 1) return "Hace poco";
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `Hace ${days} d`;
  return date.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}
