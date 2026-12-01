import { useState } from "react";
import { setStaffStatus } from "../../services/mockBackend/staffService";
import { STAFF_ROLES, type Staff } from "../../services/mockBackend/types";
import { useDialogs } from "../actions";
import { DataTable, NoMatches } from "../ui/DataTable";
import { useAction, useConfirm } from "../ui/overlays";
import { Btn, Card, EmptyState, FilterDropdown, Notice, PageHeader, Person, SearchBar, StatusBadge, Toolbar } from "../ui/ui";
import { useData } from "../useData";

export function StaffPage() {
  const data = useData();
  const { db } = data;
  const { open } = useDialogs();
  const confirm = useConfirm();
  const { busy, run } = useAction();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const rows = db.staff.filter((s) => `${s.name} ${s.email} ${s.department}`.toLowerCase().includes(q.trim().toLowerCase()) && (!role || s.role === role) && (!status || s.status === status));

  const toggle = async (s: Staff) => {
    const next = s.status === "Active" ? "Inactive" : "Active";
    if (next === "Inactive" && !(await confirm({ title: `Deactivate ${s.name}?`, message: "They can no longer be assigned new leads.", confirmLabel: "Deactivate", danger: true }))) return;
    await run(() => setStaffStatus(s.id, next), `${s.name} is now ${next.toLowerCase()}.`);
  };

  return (
    <>
      <PageHeader title="Staff" description={`${db.staff.length} team members · ${db.staff.filter((s) => s.status === "Active").length} active`} actions={<Btn variant="primary" icon="plus" onClick={() => open({ kind: "staff" })}>Add Staff</Btn>} />
      <div className="mb-2"><Notice tone="demo">Demo mode: no invitations or logins are created, and roles don’t restrict access yet.</Notice></div>
      <Card>
        <Toolbar><SearchBar value={q} onChange={setQ} placeholder="Search staff" /><FilterDropdown label="Role" value={role} onChange={setRole} options={STAFF_ROLES} /><FilterDropdown label="Status" value={status} onChange={setStatus} options={["Active", "Inactive"]} /></Toolbar>
        <DataTable<Staff> label="Staff" rows={rows} resetKey={q + role + status} initialSort={{ column: "Name" }} onRowClick={(s) => open({ kind: "staffProfile", id: s.id })} empty={db.staff.length ? <NoMatches /> : <EmptyState title="No staff yet" />}
          columns={[
            { header: "Name", cell: (s) => <button type="button" onClick={() => open({ kind: "staffProfile", id: s.id })}><Person name={s.name} sub={s.email} /></button>, sort: (s) => s.name },
            { header: "Phone", cell: (s) => <span className="whitespace-nowrap">{s.phone}</span> },
            { header: "Role", cell: (s) => s.role, sort: (s) => s.role },
            { header: "Department", cell: (s) => s.department || "—", sort: (s) => s.department },
            { header: "Joined", cell: (s) => data.date(s.joinDate), sort: (s) => s.joinDate },
            { header: "Status", cell: (s) => <StatusBadge status={s.status} />, sort: (s) => s.status },
            { header: "Actions", cell: (s) => <span className="inline-flex gap-1"><Btn small onClick={() => open({ kind: "staff", id: s.id })}>Edit</Btn><Btn small disabled={busy} onClick={() => toggle(s)}>{s.status === "Active" ? "Deactivate" : "Activate"}</Btn></span> },
          ]} />
      </Card>
    </>
  );
}
