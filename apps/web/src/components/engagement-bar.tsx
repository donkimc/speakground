import { type EngagementTarget, formatVisitCount } from "@fluentloop/core";
import { KoreanHint } from "@fluentloop/ui";

import { LikeButton } from "./like-button";

/** Visit or read count, plus the like button. */
export function EngagementBar({
  target,
  likeHref,
  visitCount,
  likeCount,
  liked,
}: {
  target: EngagementTarget;
  likeHref: string;
  visitCount: number;
  likeCount: number;
  liked: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div>
        <p className="text-sm text-muted-foreground">{formatVisitCount(visitCount, target)}</p>
        <KoreanHint>{target === "post" ? "읽은 사람 수예요." : "방문한 사람 수예요."}</KoreanHint>
      </div>
      <LikeButton
        key={`${liked}-${likeCount}`}
        href={likeHref}
        liked={liked}
        likeCount={likeCount}
      />
    </div>
  );
}
