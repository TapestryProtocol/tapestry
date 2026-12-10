import React from "react";

/* Buttons (Design System v1.0 p17). Primary = Aurora Purple fill with a tinted
   shadow and a 2px hover lift; Secondary = 2px Aurora-Purple outline; neutral =
   Ink-on-light / white-on-dark for the one CTA that isn't a brand moment. */
const SIZES = {
  sm: { height: 36, padding: "0 16px", fontSize: "var(--text-sm)" },
  default: { height: 44, padding: "8px 24px", fontSize: "var(--text-sm)" },
  lg: { height: 48, padding: "0 32px", fontSize: "var(--text-base)" },
  xl: { height: 56, padding: "0 40px", fontSize: "var(--text-lg)" },
  icon: { height: 40, width: 40, padding: 0, fontSize: "var(--text-sm)" },
};

const VARIANTS = {
  primary: {
    background: "rgb(var(--brand-primary))",
    color: "#fff",
    border: "1px solid transparent",
    boxShadow: "var(--shadow-primary-lg)",
  },
  secondary: {
    background: "transparent",
    color: "rgb(var(--brand-link))",
    border: "2px solid rgb(var(--brand-link))",
  },
  neutral: {
    background: "hsl(var(--foreground))",
    color: "hsl(var(--background))",
    border: "1px solid transparent",
    boxShadow: "var(--shadow-sm)",
  },
  ghost: { background: "transparent", color: "hsl(var(--foreground))", border: "1px solid transparent" },
  outline: {
    background: "hsl(var(--card))",
    color: "hsl(var(--foreground))",
    border: "1px solid hsl(var(--border))",
  },
  destructive: {
    background: "#dc2626",
    color: "#fff",
    border: "1px solid transparent",
    boxShadow: "0 10px 15px -3px rgb(220 38 38 / 0.30)",
  },
  link: { background: "transparent", color: "rgb(var(--brand-link))", border: "1px solid transparent", padding: 0, height: "auto" },
};

const HOVER = {
  primary: { background: "rgb(var(--brand-primary-hover))", transform: "var(--lift-cta-hover)", boxShadow: "var(--shadow-lg)" },
  secondary: { background: "rgb(var(--brand-link) / 0.10)" },
  neutral: { background: "hsl(var(--foreground) / 0.9)" },
  ghost: { background: "hsl(var(--muted))" },
  outline: { background: "hsl(var(--muted))", borderColor: "var(--slate-300)" },
  destructive: { background: "#b91c1c" },
  link: { textDecoration: "underline", textUnderlineOffset: "4px" },
};

export function Button({
  variant = "primary",
  size = "default",
  pill = false,
  disabled = false,
  icon,
  iconRight,
  className = "",
  style,
  children,
  ...rest
}) {
  const [hover, setHover] = React.useState(false);
  const base = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    whiteSpace: "nowrap",
    fontFamily: "var(--font-sans)",
    fontWeight: "var(--font-weight-semibold)",
    lineHeight: 1,
    borderRadius: pill ? "var(--radius-full)" : "var(--radius-lg)",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1,
    transition: "background var(--duration-base) var(--ease-out), transform var(--duration-base) var(--ease-out), box-shadow var(--duration-base) var(--ease-out), border-color var(--duration-base) var(--ease-out)",
  };
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className={className}
      style={{ ...base, ...SIZES[size], ...VARIANTS[variant], ...(hover && !disabled ? HOVER[variant] : null), ...style }}
      {...rest}
    >
      {icon}
      {size === "icon" ? null : children}
      {iconRight}
    </button>
  );
}
