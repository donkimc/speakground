"use client";

import {
  fitWithin,
  LEVEL_BANDS,
  type LevelBand,
  type Locale,
  type ProfileFruit,
} from "@fluentloop/core";
import { Button, Input, KoreanHint, Label } from "@fluentloop/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import { FruitIcon } from "@/components/fruit-icon";
import { fruitLabel, FruitPicker } from "@/components/fruit-picker";
import { COPY } from "@/lib/copy";

async function encodePicture(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const size = fitWithin(bitmap.width, bitmap.height, 400);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas");
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("encode");
  return blob;
}

export function ProfileSettings({
  locale,
  showHostTools,
  initial,
}: {
  locale: Locale;
  showHostTools: boolean;
  initial: {
    userId: string;
    displayName: string;
    profileFruit: ProfileFruit;
    hasCustomPicture: boolean;
    emailPrivate: boolean;
    emailInvites: boolean;
    emailGroup: boolean;
    englishLevel: LevelBand;
  };
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initial.displayName);
  const [fruit, setFruit] = useState<ProfileFruit | null>(
    initial.hasCustomPicture ? null : initial.profileFruit,
  );
  const [fileKey, setFileKey] = useState(0);
  const [englishLevel, setEnglishLevel] = useState<LevelBand>(initial.englishLevel);
  const [emailPrivate, setEmailPrivate] = useState(initial.emailPrivate);
  const [emailInvites, setEmailInvites] = useState(initial.emailInvites);
  const [emailGroup, setEmailGroup] = useState(initial.emailGroup);
  const [picture, setPicture] = useState<File | null>(null);
  const [levelOpen, setLevelOpen] = useState(false);
  const [pictureOpen, setPictureOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const pictureInput = useRef<HTMLInputElement>(null);
  const ko = locale === "ko";
  const pictureSummary = picture
    ? picture.name
    : fruit
      ? fruitLabel(locale, fruit)
      : ko
        ? "내 사진"
        : "Your photo";

  return (
    <form
      className="mb-8 space-y-4 rounded-lg border border-border bg-card p-4"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        startTransition(async () => {
          const response = await fetch("/api/settings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              displayName,
              profileFruit: fruit ?? initial.profileFruit,
              useFruit: picture === null && fruit !== null,
              emailPrivate,
              emailInvites,
              emailGroup,
              englishLevel,
            }),
          });
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          if (!response.ok) {
            setError(data.error ?? "Could not save.");
            return;
          }
          if (picture) {
            let blob: Blob;
            try {
              blob = await encodePicture(picture);
            } catch {
              setError("This picture's format isn't supported. Try a JPEG or PNG.");
              return;
            }
            const form = new FormData();
            form.set("photo", blob, "picture.jpg");
            const uploaded = await fetch("/api/settings/picture", { method: "POST", body: form });
            const uploadedData = (await uploaded.json().catch(() => ({}))) as { error?: string };
            if (!uploaded.ok) {
              setError(uploadedData.error ?? "Could not upload the picture.");
              return;
            }
            setPicture(null);
          }
          router.refresh();
        });
      }}
    >
      <h2 className="text-lg font-semibold">{locale === "ko" ? "프로필" : "Profile"}</h2>
      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="space-y-1">
        <Label htmlFor="settings-name">{locale === "ko" ? "별명" : "Nickname"}</Label>
        <Input
          id="settings-name"
          required
          minLength={2}
          maxLength={40}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Button
          type="button"
          variant="secondary"
          className="w-full justify-between"
          aria-expanded={levelOpen}
          aria-controls="english-level-choices"
          onClick={() => setLevelOpen((open) => !open)}
        >
          <span>{ko ? "영어 레벨" : "English level"}</span>
          <span>{englishLevel}</span>
        </Button>
        {levelOpen ? (
          <fieldset id="english-level-choices" className="space-y-2">
            <legend className="sr-only">{ko ? "영어 레벨" : "English level"}</legend>
            <p className="text-sm text-muted-foreground">
              {ko
                ? "퀴즈를 잘 보면 한 단계 올라가고, 많이 틀리면 한 단계 내려갑니다."
                : "A strong quiz moves you up one step. A weak quiz moves you down one step."}
            </p>
            {locale === "en" ? (
              <KoreanHint>
                퀴즈를 잘 보면 한 단계 올라가고, 많이 틀리면 한 단계 내려갑니다.
              </KoreanHint>
            ) : null}
            <div className="grid grid-cols-5 gap-2">
              {LEVEL_BANDS.map((band) => {
                const selected = englishLevel === band;
                return (
                  <label
                    key={band}
                    className={
                      selected
                        ? "flex min-h-11 cursor-pointer items-center justify-center rounded-[14px] border-2 border-accent-foreground bg-accent px-1 py-2 text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                        : "flex min-h-11 cursor-pointer items-center justify-center rounded-[14px] border-2 border-border bg-card px-1 py-2 text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
                    }
                  >
                    <input
                      type="radio"
                      name="english-level"
                      value={band}
                      checked={selected}
                      onChange={() => setEnglishLevel(band)}
                      onClick={() => setLevelOpen(false)}
                      className="sr-only"
                    />
                    {band}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : null}
        <Button asChild variant="secondary" className="w-full">
          <Link href="/placement">{COPY[locale].placementTest}</Link>
        </Button>
      </div>
      <div className="space-y-2">
        <Button
          type="button"
          variant="secondary"
          className="w-full justify-between"
          aria-expanded={pictureOpen}
          aria-controls="profile-picture-choices"
          onClick={() => setPictureOpen((open) => !open)}
        >
          <span className="flex items-center gap-2">
            {picture ? null : fruit ? (
              <FruitIcon fruit={fruit} className="size-8" />
            ) : initial.hasCustomPicture ? (
              // Custom pictures are served only to members of this group.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/profile/${initial.userId}`}
                alt=""
                width={32}
                height={32}
                className="size-8 rounded-full object-cover"
              />
            ) : null}
            {ko ? "프로필 그림" : "Profile picture"}
          </span>
          <span className="truncate">{pictureSummary}</span>
        </Button>
        {pictureOpen ? (
          <div id="profile-picture-choices" className="space-y-2">
            <FruitPicker
              locale={locale}
              legend={ko ? "프로필 그림" : "Profile picture"}
              name="settings-fruit"
              value={picture ? null : fruit}
              onChange={(next) => {
                setFruit(next);
                setPicture(null);
                setFileKey((key) => key + 1);
                setPictureOpen(false);
              }}
            />
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => pictureInput.current?.click()}
            >
              {ko ? "사진 올리기" : "Upload your own picture"}
            </Button>
          </div>
        ) : null}
        <input
          ref={pictureInput}
          id="settings-picture"
          key={fileKey}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            setPicture(event.target.files?.[0] ?? null);
            setPictureOpen(false);
          }}
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">
          {locale === "ko" ? "자리를 비웠을 때 이메일" : "Email while you are away"}
        </legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailPrivate}
            onChange={(event) => setEmailPrivate(event.target.checked)}
          />
          {locale === "ko" ? "개인 메시지" : "Private messages"}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailInvites}
            onChange={(event) => setEmailInvites(event.target.checked)}
          />
          {locale === "ko" ? "초대" : "Invitations"}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailGroup}
            onChange={(event) => setEmailGroup(event.target.checked)}
          />
          {locale === "ko" ? "그룹 메시지" : "Group messages"}
        </label>
      </fieldset>
      <Button type="submit" disabled={pending}>
        {pending
          ? locale === "ko"
            ? "저장 중…"
            : "Saving…"
          : locale === "ko"
            ? "프로필 저장"
            : "Save profile"}
      </Button>
      {showHostTools ? (
        <Button asChild className="w-full">
          <Link href="/host">{COPY[locale].hostTools}</Link>
        </Button>
      ) : null}
    </form>
  );
}
