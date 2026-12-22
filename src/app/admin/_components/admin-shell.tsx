"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import BarChartIcon from "@mui/icons-material/BarChart";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import MenuIcon from "@mui/icons-material/Menu";
import PeopleIcon from "@mui/icons-material/People";
import QuizIcon from "@mui/icons-material/Quiz";
import ScienceIcon from "@mui/icons-material/Science";
import SettingsIcon from "@mui/icons-material/Settings";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { adminLogout } from "../actions";

const NAV = [
  { label: "Overview", href: "/admin", Icon: DashboardIcon },
  { label: "Participants", href: "/admin/participants", Icon: PeopleIcon },
  { label: "Sandbox", href: "/admin/sandbox", Icon: ScienceIcon },
  { label: "Scores", href: "/admin/scores", Icon: BarChartIcon },
  { label: "Stories", href: "/admin/stories", Icon: MenuBookIcon },
  { label: "Questionnaire", href: "/admin/questionnaire", Icon: QuizIcon },
  { label: "Settings", href: "/admin/settings", Icon: SettingsIcon },
  { label: "Export", href: "/admin/export", Icon: DownloadIcon },
];
const WIDTH = 220;

function NavList({ pathname, onNavigate }: { pathname: string | null; onNavigate: () => void }) {
  const isCurrent = (href: string) => (href === "/admin" ? pathname === href : !!pathname?.startsWith(href));
  return (
    <List component="nav" aria-label="Admin sections">
      {NAV.map(({ label, href, Icon }) => (
        <ListItemButton key={href} component={Link} href={href} selected={isCurrent(href)} onClick={onNavigate}>
          <ListItemIcon sx={{ minWidth: 40 }}>
            <Icon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={label} />
        </ListItemButton>
      ))}
    </List>
  );
}

/** Reads the URL, so it sits behind its own Suspense boundary (the URL is only known at request time). */
function CurrentNav({ onNavigate }: { onNavigate: () => void }) {
  return <NavList pathname={usePathname()} onNavigate={onNavigate} />;
}

export function AdminShell({ user, children }: { user: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const nav = (
    <Suspense fallback={<NavList pathname={null} onNavigate={close} />}>
      <CurrentNav onNavigate={close} />
    </Suspense>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar position="fixed" elevation={1} sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          <IconButton color="inherit" edge="start" aria-label="Open menu" onClick={() => setOpen(true)} sx={{ mr: 1, display: { md: "none" } }}>
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontSize: "1.1rem" }}>
            Story Study · Admin
          </Typography>
          {user}
          <form action={adminLogout}>
            <Button color="inherit" type="submit">
              Log out
            </Button>
          </form>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{ display: { xs: "none", md: "block" }, width: WIDTH, flexShrink: 0, "& .MuiDrawer-paper": { width: WIDTH } }}
      >
        <Toolbar />
        {nav}
      </Drawer>
      <Drawer
        variant="temporary"
        open={open}
        onClose={() => setOpen(false)}
        sx={{ display: { md: "none" }, "& .MuiDrawer-paper": { width: WIDTH } }}
      >
        {nav}
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}
