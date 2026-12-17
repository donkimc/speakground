import { canPostIn, POST_CATEGORIES, type PostCategory } from "@fluentloop/core";

import { ActivityBar } from "@/components/activity-bar";
import { CATEGORY_LABEL } from "@/lib/board";
import { memberOrRedirect } from "@/lib/member";

import { PostForm } from "../post-form";

export const dynamic = "force-dynamic";

export default async function NewPostPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const member = await memberOrRedirect("board.post");
  const categories = POST_CATEGORIES.filter((c) => canPostIn(c, member.role)).map((value) => ({
    value,
    label: `${CATEGORY_LABEL[value].en} (${CATEGORY_LABEL[value].ko})`,
  }));
  const { category: wanted } = await searchParams;
  const category =
    categories.find((c) => c.value === wanted)?.value ?? ("free" satisfies PostCategory);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-12">
      <ActivityBar fallbackHref="/board" endHref="/board" endLabel="End writing" />
      <h1 className="mb-6 text-2xl font-bold tracking-tight">New post</h1>
      <PostForm categories={categories} initial={{ category, title: "", body: "" }} />
    </main>
  );
}
