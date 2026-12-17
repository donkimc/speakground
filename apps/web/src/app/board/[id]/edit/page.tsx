import { notFound, redirect } from "next/navigation";

import { ActivityBar } from "@/components/activity-bar";
import { loadPost } from "@/lib/board";
import { memberOrRedirect } from "@/lib/member";

import { PostForm } from "../../post-form";

export const dynamic = "force-dynamic";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const member = await memberOrRedirect("board.post");
  const { id } = await params;
  const post = await loadPost(member, id);
  if (!post) notFound();
  if (!post.canEdit) redirect(`/board/${id}`);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-12">
      <ActivityBar fallbackHref={`/board/${id}`} endHref={`/board/${id}`} endLabel="End editing" />
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Edit post</h1>
      <PostForm
        postId={id}
        categories={[]}
        initial={{ category: post.category, title: post.title, body: post.body }}
      />
    </main>
  );
}
