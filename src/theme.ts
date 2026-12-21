"use client";

import { createTheme } from "@mui/material/styles";

declare module "@mui/material/styles" {
  interface TypographyVariants {
    story: React.CSSProperties;
  }
  interface TypographyVariantsOptions {
    story?: React.CSSProperties;
  }
}
declare module "@mui/material/Typography" {
  interface TypographyPropsVariantOverrides {
    story: true;
  }
}

export const theme = createTheme({
  palette: {
    primary: { main: "#2f4b7c" },
    background: { default: "#faf9f7", paper: "#ffffff" },
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
    // Reading text for the stories
    story: {
      fontFamily: "var(--font-story), Georgia, serif",
      fontSize: "1.2rem",
      lineHeight: 1.75,
    },
  },
});
