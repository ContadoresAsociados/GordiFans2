"use client";

import { useEffect, useState } from "react";
import PostCard from "@/components/PostCard";
import { fetchPosts, type Post } from "@/lib/api";

export default function PostList({ path, empty }: { path: string; empty: string }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchPosts(path)
      .then(setPosts)
      .catch(() => setError(true));
  }, [path]);

  if (error) return <p className="py-12 text-center text-zinc-500">No pudimos cargar las publicaciones. Intenta de nuevo en un momento.</p>;
  if (!posts) return <p className="py-12 text-center text-zinc-500">Cargando publicaciones…</p>;
  if (posts.length === 0) return <p className="py-12 text-center text-zinc-500">{empty}</p>;

  return (
    <div className="space-y-6">
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
    </div>
  );
}
