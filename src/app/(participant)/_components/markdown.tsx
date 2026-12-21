import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import ReactMarkdown, { type Components } from "react-markdown";

const heading: Components["h1"] = ({ children }) => (
  <Typography variant="h5" component="h2" sx={{ mb: 2, fontFamily: "inherit" }}>
    {children}
  </Typography>
);

function components(variant: "body1" | "story"): Components {
  return {
    h1: heading,
    h2: heading,
    h3: heading,
    h4: heading,
    h5: heading,
    h6: heading,
    hr: () => <Divider sx={{ my: 4, mx: "auto", width: "30%" }} />,
    p: ({ children }) => (
      <Typography variant={variant} component="p" sx={{ mb: 2, whiteSpace: "pre-line" }}>
        {children}
      </Typography>
    ),
    li: ({ children }) => (
      <Typography variant={variant} component="li" sx={{ mb: 0.5 }}>
        {children}
      </Typography>
    ),
  };
}

export function Markdown({ text, variant = "body1" }: { text: string; variant?: "body1" | "story" }) {
  return <ReactMarkdown components={components(variant)}>{text}</ReactMarkdown>;
}
