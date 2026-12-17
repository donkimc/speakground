"use client";

import type { Locale, ProfileFruit } from "@fluentloop/core";
import { Button, Input, Label } from "@fluentloop/ui";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FruitPicker } from "@/components/fruit-picker";
import type { AppCopy } from "@/lib/copy";

export function OnboardingForm({
  suggestedName,
  groupName,
  copy,
  locale,
}: {
  suggestedName: string;
  groupName: string;
  copy: AppCopy;
  locale: Locale;
}) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(suggestedName);
  const [fruit, setFruit] = useState<ProfileFruit>("peach");
  const [emailPrivate, setEmailPrivate] = useState(false);
  const [emailInvites, setEmailInvites] = useState(false);
  const [emailGroup, setEmailGroup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName,
          profileFruit: fruit,
          emailPrivate,
          emailInvites,
          emailGroup,
          consent: true,
        }),
      });
      const data = (await response.json()) as { error?: string; status?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save your profile.");
        return;
      }
      router.replace(data.status === "active" ? "/" : "/pending");
      router.refresh();
    });
  }

  return (
    <form className="space-y-6" onSubmit={onSubmit}>
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">{groupName}</p>
        <h1 className="text-2xl font-bold tracking-tight">{copy.almost}</h1>
        <p className="text-muted-foreground">{copy.nickHelp}</p>
      </div>

      {error ? (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="displayName">{copy.nickLabel}</Label>
        <Input
          id="displayName"
          name="displayName"
          required
          minLength={2}
          maxLength={40}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          autoComplete="nickname"
        />
      </div>

      <FruitPicker
        locale={locale}
        legend={copy.fruitLegend}
        name="profileFruit"
        value={fruit}
        onChange={setFruit}
      />

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{copy.mailLegend}</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailPrivate}
            onChange={(event) => setEmailPrivate(event.target.checked)}
          />
          {copy.mailPrivate}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailInvites}
            onChange={(event) => setEmailInvites(event.target.checked)}
          />
          {copy.mailInvite}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailGroup}
            onChange={(event) => setEmailGroup(event.target.checked)}
          />
          {copy.mailGroup}
        </label>
      </fieldset>

      <p className="text-sm text-muted-foreground">{copy.consent}</p>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? copy.saving : copy.joinGroup}
      </Button>
    </form>
  );
}
