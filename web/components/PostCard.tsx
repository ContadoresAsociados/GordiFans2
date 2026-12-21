import Link from "next/link";
import { type Post, timeAgo } from "@/lib/api";

function Avatar({ name, photo }: { name: string; photo?: string }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo} alt="" className="h-11 w-11 rounded-full object-cover" />;
  }
  return (
    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-100 font-bold text-rose-700">
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export default function PostCard({ post }: { post: Post }) {
  const profileHref = post.userId ? `/c/${post.userId}` : undefined;
  const header = (
    <div className="flex items-center gap-3">
      <Avatar name={post.author} photo={post.authorPhoto} />
      <div>
        <p className="font-semibold text-plum-950">{post.author}</p>
        <p className="text-xs text-zinc-500">
          {post.handle ? `${post.handle} · ` : ""}
          {timeAgo(post.createdAt)}
        </p>
      </div>
    </div>
  );

  return (
    <article className="overflow-hidden rounded-2xl border border-plum-900/10 bg-white shadow-sm">
      <div className="p-5">{profileHref ? <Link href={profileHref}>{header}</Link> : header}</div>

      {post.isPremium ? (
        <div className="flex aspect-[4/5] flex-col items-center justify-center gap-3 bg-gradient-to-br from-plum-900 to-rose-700 p-6 text-center text-white">
          <span className="text-4xl" aria-hidden>🔒</span>
          <p className="text-lg font-semibold">Contenido exclusivo</p>
          <Link href={`/buy/${post.id}`} className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-plum-950 hover:bg-rose-50">
            Desbloquear
          </Link>
        </div>
      ) : post.image ? (
        post.isVideo ? (
          <video src={post.image} controls playsInline className="max-h-[70vh] w-full bg-black object-contain" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.image} alt={post.text || `Publicación de ${post.author}`} className="max-h-[70vh] w-full bg-zinc-100 object-cover" loading="lazy" />
        )
      ) : null}

      {(post.text || post.likes > 0) && (
        <div className="space-y-3 p-5">
          {post.text && <p className="whitespace-pre-line text-zinc-800">{post.text}</p>}
          <p className="text-sm text-zinc-500">❤️ {post.likes}</p>
        </div>
      )}
    </article>
  );
}
