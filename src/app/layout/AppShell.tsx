import { useEffect, useState, type ReactNode } from "react";
import { restoreSeedData, useDbProblem } from "../../services/mockBackend/database";
import { Btn, LoadingSkeleton, Notice } from "../ui/ui";
import { Drawer } from "../ui/overlays";
import { AppHeader } from "./AppHeader";
import { SidebarContent } from "./AppSidebar";

const KEY = "clinicflow_sidebar";
let hydrated = false;

export function AppShell({ path, children }: { path: string; children: ReactNode }) {
  const problem = useDbProblem();
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return saved ? saved === "1" : window.innerWidth < 1200;
  });
  const [drawer, setDrawer] = useState(false);
  const [ready, setReady] = useState(hydrated);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => { hydrated = true; setReady(true); }, 350);
    return () => clearTimeout(timer);
  }, [ready]);
  useEffect(() => setDrawer(false), [path]);

  const toggle = () => {
    if (window.innerWidth < 768) setDrawer(true);
    else setCollapsed((c) => { localStorage.setItem(KEY, c ? "0" : "1"); return !c; });
  };

  return (
    <div className="flex min-h-dvh bg-paper">
      <aside className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-ink/8 bg-white transition-[width] duration-300 md:flex ${collapsed ? "w-[72px]" : "w-[236px]"}`}>
        <SidebarContent path={path} collapsed={collapsed} />
      </aside>
      {drawer && (
        <Drawer title="Menu" onClose={() => setDrawer(false)}>
          <div className="flex flex-col"><SidebarContent path={path} collapsed={false} onNavigate={() => setDrawer(false)} /></div>
        </Drawer>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onMenu={toggle} />
        <main className="mx-auto w-full max-w-[1500px] flex-1 p-2 sm:p-4">
          {problem === "corrupt" && (
            <div className="mb-3"><Notice tone="error">The saved demo data is damaged and wasn’t loaded. Nothing has been overwritten yet. <Btn small className="ml-2" onClick={() => restoreSeedData()}>Restore seed data</Btn></Notice></div>
          )}
          {problem === "unavailable" && <div className="mb-3"><Notice tone="error">Browser storage is blocked, so changes can’t be saved.</Notice></div>}
          {ready ? children : <LoadingSkeleton />}
        </main>
      </div>
    </div>
  );
}
