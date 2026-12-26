import { can, POST_CATEGORIES, type PostCategory } from "@fluentloop/core";
import { listBoards } from "@fluentloop/db";
import { Badge, Button, KoreanHint } from "@fluentloop/ui";
import Link from "next/link";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { CATEGORY_LABEL, loadPosts } from "@/lib/board";
import { COPY } from "@/lib/copy";
import { currentLocale } from "@/lib/current-locale";
import { getDb } from "@/lib/db";
import { memberOrRedirect } from "@/lib/member";

import { NewBoardForm } from "./new-board-form";

export const dynamic = "force-dynamic";

export default async function BoardPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const member = await memberOrRedirect();
  const locale = await currentLocale();
  const copy = COPY[locale];
  const namedBoards = await listBoards(getDb(), member.groupId);
  const { category: raw } = await searchParams;
  const category = POST_CATEGORIES.includes(raw as PostCategory) ? (raw as PostCategory) : null;
  const posts = await loadPosts(member, category);

  const filters: { href: string; label: string; active: boolean }[] = [
    { href: "/board", label: copy.all, active: category === null },
    ...POST_CATEGORIES.map((value) => ({
      href: `/board?category=${value}`,
      label: locale === "ko" ? CATEGORY_LABEL[value].ko : CATEGORY_LABEL[value].en,
      active: category === value,
    })),
  ];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/" endHref="/" endLabel={copy.end} />
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{copy.board}</h1>
          {locale === "en" ? <KoreanHint>게시판</KoreanHint> : null}
        </div>
        <Button asChild size="sm">
          <Link href={category ? `/board/new?category=${category}` : "/board/new"}>
            {copy.newPost}
          </Link>
        </Button>
      </div>
      {can(member.role, "active", "board.moderate") ? <NewBoardForm /> : null}
      {namedBoards.length > 0 ? (
        <ul className="mb-4 flex flex-wrap gap-2">
          {namedBoards.map((board) => (
            <li key={board.id}>
              <Badge>{board.title}</Badge>
            </li>
          ))}
        </ul>
      ) : null}

      <nav aria-label="Categories" className="-mx-4 mb-6 overflow-x-auto px-4">
        <ul className="flex gap-2">
          {filters.map((filter) => (
            <li key={filter.href}>
              <Link
                href={filter.href}
                aria-current={filter.active ? "page" : undefined}
                className={
                  filter.active
                    ? "inline-flex h-9 items-center rounded-full bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground"
                    : "inline-flex h-9 items-center rounded-full bg-muted px-3 text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground"
                }
              >
                {filter.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {posts.length === 0 ? (
        <p className="text-sm text-muted-foreground">No posts yet. Start the conversation.</p>
      ) : (
        <ul className="space-y-3">
          {posts.map((post) => (
            <li key={post.id}>
              <Link
                href={`/board/${post.id}`}
                className="block space-y-1 rounded-lg border border-border bg-card px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex flex-wrap items-center gap-2">
                  {post.pinned ? <Badge variant="primary">Pinned</Badge> : null}
                  <Badge variant="muted">{CATEGORY_LABEL[post.category].en}</Badge>
                </span>
                <span className="block font-semibold">{post.title}</span>
                <span className="line-clamp-2 block text-sm text-muted-foreground">
                  {post.preview}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {post.author} · {post.time}
                  {post.commentCount > 0 ? ` · ${post.commentCount} comments` : ""}
                  {` · ${post.visitCount} ${post.visitCount === 1 ? "read" : "reads"}`}
                  {` · ${post.likeCount} ${post.likeCount === 1 ? "like" : "likes"}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <AppNav />
    </main>
  );
}
