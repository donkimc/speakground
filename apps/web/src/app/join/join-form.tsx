"use client";

import { Button, Input, Label } from "@fluentloop/ui";
import { useEffect, useState, useTransition } from "react";

import { authClient } from "@/lib/auth-client";
import { COOKIE_CHOICE_EVENT, readCookieChoice, writeCookieChoice } from "@/lib/cookie-choice";
import type { AppCopy } from "@/lib/copy";

export function JoinForm({ returning, copy }: { returning: boolean; copy: AppCopy }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [cookieChoice, setCookieChoice] = useState<ReturnType<typeof readCookieChoice> | "pending">(
    "pending",
  );

  useEffect(() => {
    const sync = () => setCookieChoice(readCookieChoice());
    sync();
    window.addEventListener(COOKIE_CHOICE_EVENT, sync);
    return () => window.removeEventListener(COOKIE_CHOICE_EVENT, sync);
  }, []);

  const showCookieChoice = cookieChoice !== "pending" && cookieChoice !== "accepted";

  function submit(verify: boolean) {
    setError("");
    if (readCookieChoice() !== "accepted") {
      setError(copy.cookieBlocked);
      return;
    }
    startTransition(async () => {
      try {
        const address = email.trim().toLowerCase();
        if (verify) {
          const result = await authClient.signIn.emailOtp({ email: address, otp: code });
          if (result.error) {
            setError(result.error.status === 429 ? copy.busyError : copy.codeError);
            return;
          }
          window.location.replace("/onboarding");
        } else {
          const result = await authClient.emailOtp.sendVerificationOtp({
            email: address,
            type: "sign-in",
          });
          if (result.error) {
            setError(
              result.error.status === 429 ? copy.busyError : result.error.message || copy.sendError,
            );
            return;
          }
          setEmail(address);
          setCode("");
          setSent(true);
        }
      } catch {
        setError(copy.reachError);
      }
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit(sent);
      }}
    >
      <h1 className="text-2xl font-bold">
        {sent ? copy.codeTitle : returning ? copy.loginTitle : copy.joinTitle}
      </h1>
      {showCookieChoice ? (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div>
            <h2 className="font-semibold">{copy.cookieTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{copy.cookieBody}</p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => writeCookieChoice("refused")}
            >
              {copy.cookieRefuse}
            </Button>
            <Button
              type="button"
              className="flex-1"
              onClick={() => {
                writeCookieChoice("accepted");
                setError("");
              }}
            >
              {copy.cookieAccept}
            </Button>
          </div>
        </div>
      ) : null}
      {sent ? (
        <>
          <p>{copy.codeHelp.replaceAll("{email}", email)}</p>
          <Label htmlFor="code">{copy.codeLabel}</Label>
          <Input
            id="code"
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </>
      ) : (
        <>
          <Label htmlFor="email">{copy.emailLabel}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            disabled={pending}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <Button className="w-full" disabled={pending}>
        {pending ? copy.wait : sent ? copy.verify : copy.sendCode}
      </Button>
      {sent && (
        <div className="flex gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={pending}
            onClick={() => submit(false)}
          >
            {copy.resend}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={pending}
            onClick={() => {
              setSent(false);
              setError("");
              setCode("");
            }}
          >
            {copy.changeEmail}
          </Button>
        </div>
      )}
    </form>
  );
}
