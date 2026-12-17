export function Logo({ size = 36, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg
        className="settle block drop-shadow-[0_3px_4px_rgb(15_58_86_/_0.35)]"
        width={size}
        height={size}
        viewBox="0 0 48 48"
        aria-hidden={wordmark}
        role={wordmark ? undefined : "img"}
        aria-label={wordmark ? undefined : "SpeakGround"}
      >
        <rect
          x="2.4"
          y="2.4"
          width="43.2"
          height="43.2"
          rx="10.5"
          fill="#b7e3fa"
          stroke="#0f3a56"
          strokeWidth="3"
        />
        <text
          x="24"
          y="28"
          textAnchor="middle"
          fontFamily="inherit"
          fontSize="20"
          fontWeight="700"
          letterSpacing="-0.8"
        >
          <tspan fill="#143044">S</tspan>
          <tspan fill="#17608f">G</tspan>
        </text>
        <rect x="12" y="33.2" width="24" height="3.4" rx="1.7" fill="#0f3a56" />
      </svg>
      {wordmark ? (
        <span className="font-sans text-lg font-semibold tracking-tight text-foreground">
          Speak<span className="text-accent-foreground">Ground</span>
        </span>
      ) : null}
    </span>
  );
}
