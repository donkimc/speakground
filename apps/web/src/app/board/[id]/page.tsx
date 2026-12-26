import { Badge, KoreanHint } from "@fluentloop/ui";
import { notFound } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { AppNav } from "@/components/app-nav";
import { EngagementBar } from "@/components/engagement-bar";
import { CATEGORY_LABEL, loadPost } from "@/lib/board";
import { memberOrRedirect } from "@/lib/member";

import { PostActions } from "./post-actions";

export const dynamic = "force-dynamic";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect();
  const { id } = await params;
  const post = await loadPost(member, id, { recordVisit: true });
  if (!post) notFound();
  const label = CATEGORY_LABEL[post.category];

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-12 pb-28">
      <ActivityBar fallbackHref="/board" endHref="/board" endLabel="End" />
      <article className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {post.pinned ? <Badge variant="primary">Pinned</Badge> : null}
          <Badge variant="muted">{label.en}</Badge>
        </div>
        <KoreanHint>{label.ko}</KoreanHint>
        <h1 className="text-2xl font-bold tracking-tight">{post.title}</h1>
        <p className="text-sm text-muted-foreground">
          {post.author} · {post.time}
          {post.edited ? " · edited" : ""}
        </p>
        <p className="whitespace-pre-wrap">{post.body}</p>
        <EngagementBar
          target="post"
          likeHref={`/api/posts/${post.id}/like`}
          visitCount={post.visitCount}
          likeCount={post.likeCount}
          liked={post.liked}
        />
      </article>
      <PostActions post={post} />
      <AppNav />
    </main>
  );
}
