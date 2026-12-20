"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type Post = {
  id: string;
  title?: string;
  content?: string;
  author?: string;
  authorName?: string;
  createdAt?: string;
  likes?: number;
  reactions?: string[];
};

export default function Home() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true);
      try {
        const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
        const res = await fetch(`${base}/posts`);
        if (!res.ok) throw new Error("fetch failed");
        const data = await res.json();
        setPosts(data);
      } catch (err) {
        console.error(err);
        setPosts([]);
      } finally {
        setLoading(false);
      }
    };
    fetchPosts();
  }, []);

  const formatDate = (isoString?: string) => {
    if (!isoString) return "";
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      
      if (diffHours < 1) return "Hace poco";
      if (diffHours < 24) return `Hace ${diffHours}h`;
      if (diffDays < 7) return `Hace ${diffDays}d`;
      return date.toLocaleDateString();
    } catch {
      return "";
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-zinc-50 to-zinc-100 dark:from-black dark:to-zinc-900">
      <main className="mx-auto max-w-2xl px-6 py-12">
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-2">
            <Image src="/favicon.ico" alt="logo" width={48} height={48} />
            <h1 className="text-4xl font-bold text-zinc-900 dark:text-white">GordiFans</h1>
          </div>
          <p className="text-zinc-600 dark:text-zinc-400">Community Feed</p>
        </div>

        <section>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-zinc-900 dark:text-white">Latest Posts</h2>
            <a href="/admin/moderation" className="rounded bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500">Moderación</a>
          </div>
          
          {loading && (
            <div className="text-center py-8">
              <p className="text-zinc-600 dark:text-zinc-400">Loading posts...</p>
            </div>
          )}
          
          {!loading && posts && posts.length === 0 && (
            <div className="text-center py-12">
              <p className="text-zinc-600 dark:text-zinc-400">No posts yet. Be the first to share!</p>
            </div>
          )}
          
          <div className="space-y-4">
            {posts?.map((p) => (
              <article
                key={p.id}
                className="bg-white dark:bg-zinc-800 rounded-lg border border-zinc-200 dark:border-zinc-700 p-6 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-zinc-900 dark:text-white">{p.authorName || "Anonymous"}</h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{formatDate(p.createdAt)}</p>
                  </div>
                </div>
                
                <h4 className="text-lg font-bold text-zinc-900 dark:text-white mb-2">
                  {p.title || "Untitled"}
                </h4>
                
                <p className="text-zinc-700 dark:text-zinc-300 mb-4">
                  {p.content || "No content"}
                </p>
                
                <div className="flex items-center gap-4 pt-3 border-t border-zinc-200 dark:border-zinc-700">
                  <span className="flex items-center gap-1 text-sm text-zinc-600 dark:text-zinc-400">
                    ❤️ {p.likes || 0}
                  </span>
                  {p.reactions && p.reactions.length > 0 && (
                    <div className="flex gap-1">
                      {p.reactions.slice(0, 3).map((r, i) => (
                        <span key={i} className="text-lg">{r}</span>
                      ))}
                      {p.reactions.length > 3 && (
                        <span className="text-xs text-zinc-500">+{p.reactions.length - 3}</span>
                      )}
                    </div>
                  )}
                  <div className="ml-auto flex gap-2">
                    <a href={`/posts/${p.id}/content`} className="px-3 py-1 text-sm bg-indigo-50 text-indigo-700 rounded">Ver</a>
                    <a href={`/buy/${p.id}`} className="px-3 py-1 text-sm bg-green-600 text-white rounded">Comprar</a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
