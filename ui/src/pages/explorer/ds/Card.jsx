import React from "react";

/* The canonical surface (p17 "Card"): 16px radius, hairline border, soft shadow
   in light and none in dark. Quiet by default — pass `interactive` only for
   clickable cards, `accent` only for a card that genuinely must be noticed. */
export function Card({ interactive = false, accent = false, padding, className = "", style, children, ...rest }) {
  const [hover, setHover] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={className}
      style={{
        borderRadius: "var(--radius-2xl)",
        border: "1px solid hsl(var(--border))",
        background: "hsl(var(--card))",
        color: "hsl(var(--card-foreground))",
        boxShadow: "var(--shadow-sm)",
        padding: padding,
        transition: "box-shadow var(--duration-base) var(--ease-out), border-color var(--duration-base) var(--ease-out)",
        ...(accent
          ? {
              borderColor: "rgb(var(--brand-accent) / 0.25)",
              background: "linear-gradient(135deg, rgb(var(--brand-deep) / 0.03), rgb(var(--brand-accent) / 0.06))",
              boxShadow: "var(--shadow-accent-glow)",
            }
          : null),
        ...(interactive ? { cursor: "pointer" } : null),
        ...(interactive && hover ? { boxShadow: "var(--shadow-md)", borderColor: "rgb(var(--brand-accent) / 0.4)" } : null),
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className = "", style, children }) {
  return <div className={className} style={{ display: "flex", flexDirection: "column", gap: 6, padding: "var(--pad-card)", ...style }}>{children}</div>;
}
export function CardTitle({ className = "", style, children }) {
  return (
    <div className={className} style={{ fontFamily: "var(--font-display)", fontSize: "1.25rem", fontWeight: "var(--font-weight-semibold)", letterSpacing: "var(--tracking-tight)", lineHeight: 1, ...style }}>
      {children}
    </div>
  );
}
export function CardDescription({ className = "", style, children }) {
  return <div className={className} style={{ fontSize: "var(--text-sm)", color: "var(--text-muted)", ...style }}>{children}</div>;
}
export function CardContent({ className = "", style, children }) {
  return <div className={className} style={{ padding: "var(--pad-card)", paddingTop: 0, ...style }}>{children}</div>;
}
export function CardFooter({ className = "", style, children }) {
  return <div className={className} style={{ display: "flex", alignItems: "center", padding: "var(--pad-card)", paddingTop: 0, ...style }}>{children}</div>;
}
