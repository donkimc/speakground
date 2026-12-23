import { AndroidInstallButton } from "@/components/android-install-button";
import type { InstallCopy } from "@/lib/install-copy";

const IPHONE_IMAGES = [
  "/install/iphone-share.svg",
  "/install/iphone-add.svg",
  "/install/iphone-confirm.svg",
] as const;

const ANDROID_IMAGES = [
  "/install/android-menu.svg",
  "/install/android-install.svg",
  "/install/android-home.svg",
] as const;

function StepList({
  steps,
  images,
  alts,
}: {
  steps: readonly [string, string, string];
  images: readonly [string, string, string];
  alts: readonly [string, string, string];
}) {
  return (
    <ol className="space-y-4">
      {steps.map((step, index) => (
        <li key={step} className="space-y-2">
          <p className="text-sm leading-relaxed">
            <span className="font-semibold">{index + 1}. </span>
            {step}
          </p>
          {/* Instruction drawings are local files, so a plain image is enough. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={images[index]}
            alt={alts[index]}
            width={390}
            height={780}
            className="mx-auto h-auto w-full max-w-[220px] rounded-[20px] border border-border bg-card"
          />
        </li>
      ))}
    </ol>
  );
}

export function InstallGuide({ copy }: { copy: InstallCopy }) {
  return (
    <div className="space-y-8">
      <section id="iphone" className="scroll-mt-6 space-y-3" aria-labelledby="iphone-heading">
        <h2 id="iphone-heading" className="text-lg font-semibold">
          {copy.iphoneTitle}
        </h2>
        <StepList steps={copy.iphoneSteps} images={IPHONE_IMAGES} alts={copy.iphoneAlts} />
      </section>
      <section id="android" className="scroll-mt-6 space-y-3" aria-labelledby="android-heading">
        <h2 id="android-heading" className="text-lg font-semibold">
          {copy.androidTitle}
        </h2>
        <AndroidInstallButton
          label={copy.androidButton}
          ready={copy.androidReady}
          installed={copy.androidInstalled}
          fallback={copy.androidFallback}
        />
        <StepList steps={copy.androidSteps} images={ANDROID_IMAGES} alts={copy.androidAlts} />
      </section>
    </div>
  );
}
