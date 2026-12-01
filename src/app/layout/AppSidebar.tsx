import { LogoMark } from "../../components/brand";
import { Icon, type IconName } from "../ui/ui";
import { useData } from "../useData";

export const NAV_GROUPS: { title: string; items: { label: string; href: string; icon: IconName }[] }[] = [
  { title: "Overview", items: [{ label: "Dashboard", href: "/app/dashboard", icon: "dashboard" }] },
  { title: "Clinic", items: [
    { label: "Patients", href: "/app/patients", icon: "patients" }, { label: "Doctors", href: "/app/doctors", icon: "doctor" },
    { label: "Appointments", href: "/app/appointments", icon: "appointments" }, { label: "Calendar", href: "/app/calendar", icon: "calendar" },
  ] },
  { title: "Growth", items: [
    { label: "Instagram Leads", href: "/app/instagram-leads", icon: "instagram" }, { label: "Lead Inbox", href: "/app/inbox", icon: "inbox" },
    { label: "Instagram Integration", href: "/app/integrations/instagram", icon: "plug" },
  ] },
  { title: "Finance", items: [
    { label: "Financial Overview", href: "/app/finance", icon: "finance" }, { label: "Payments", href: "/app/payments", icon: "payments" },
    { label: "Expenses", href: "/app/expenses", icon: "expenses" },
  ] },
  { title: "Management", items: [
    { label: "Staff", href: "/app/staff", icon: "staff" }, { label: "Reports", href: "/app/reports", icon: "reports" },
    { label: "Settings", href: "/app/settings", icon: "settings" },
  ] },
];

export function SidebarContent({ path, collapsed, onNavigate }: { path: string; collapsed: boolean; onNavigate?: () => void }) {
  const { db } = useData();
  const unread = db.leads.filter((l) => l.unread).length;
  return (
    <>
      <a href="/app/dashboard" onClick={onNavigate} className={`flex items-center gap-2.5 px-3 py-4 ${collapsed ? "justify-center" : ""}`}>
        <LogoMark />
        {!collapsed && (
          <span className="leading-none">
            <span className="block text-[18px] font-semibold tracking-[-0.04em]">ClinicFlow</span>
            <span className="mt-1 block text-[10px] text-ink/55">Clinic Management System</span>
          </span>
        )}
      </a>
      <nav aria-label="Application" className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="mt-3 first:mt-0">
            {collapsed ? <hr className="mx-2 mb-2 border-ink/10" /> : <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink/40">{group.title}</p>}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active = path === item.href || path.startsWith(`${item.href}/`);
                return (
                  <li key={item.href}>
                    <a href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined} aria-label={item.label} title={collapsed ? item.label : undefined}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${collapsed ? "justify-center" : ""} ${active ? "bg-ink text-white" : "text-ink/75 hover:bg-mist hover:text-ink"}`}>
                      <Icon name={item.icon} className={`h-[18px] w-[18px] ${active ? "text-lime" : ""}`} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {!collapsed && item.href === "/app/inbox" && unread > 0 && <span className="ml-auto rounded-full bg-lime px-1.5 text-[10px] font-bold text-ink">{unread}</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </>
  );
}
