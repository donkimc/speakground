export function Logo({ size = 36, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg
        className="settle block"
        width={size}
        height={size}
        viewBox="0 0 48 48"
        aria-hidden={wordmark}
        role={wordmark ? undefined : "img"}
        aria-label={wordmark ? undefined : "SpeakGround"}
      >
        <rect x="1" y="1" width="46" height="46" rx="12" fill="#b7e3fa" />
        <text
          x="24"
          y="28"
          textAnchor="middle"
          fill="#0f3a56"
          fontFamily="inherit"
          fontSize="20"
          fontWeight="700"
          letterSpacing="-0.8"
        >
          SG
        </text>
        <rect x="14" y="33.5" width="20" height="2.6" rx="1.3" fill="#17608f" />
      </svg>
      {wordmark ? (
        <span className="text-lg font-semibold tracking-tight text-foreground">
          Speak<span className="text-accent-foreground">Ground</span>
        </span>
      ) : null}
    </span>
  );
}
