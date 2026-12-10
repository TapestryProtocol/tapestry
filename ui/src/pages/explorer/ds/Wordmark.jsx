import React from "react";

/* The handwritten Brainstorm wordmark — the DEFAULT brand signature.
   Variants: gradient (Aurora Purple→Cyan, reads on light and dark), white (for
   dark photography), black. Aspect ratio 328:73 (~4.49:1) — set `height`. */
const SRC = {
  gradient: "assets/logo/wordmark.svg",
  white: "assets/logo/wordmark-white.svg",
  black: "assets/logo/wordmark-black.svg",
};

export function Wordmark({ height = 24, variant = "gradient", basePath = "", className = "", style, ...rest }) {
  return (
    <img
      src={basePath + SRC[variant]}
      alt="Brainstorm"
      draggable={false}
      className={className}
      style={{ height, width: "auto", userSelect: "none", ...style }}
      {...rest}
    />
  );
}
