import { useMemo } from "react";
import { useDb } from "../services/mockBackend/database";
import { paidByAppointment } from "../services/mockBackend/paymentService";
import { formatDate, money, nowIn } from "../services/mockBackend/utils";

/** The store plus the lookups nearly every screen needs. */
export function useData() {
  const db = useDb();
  return useMemo(() => {
    const patients = new Map(db.patients.map((p) => [p.id, p]));
    const doctors = new Map(db.doctors.map((d) => [d.id, d]));
    const staff = new Map(db.staff.map((s) => [s.id, s]));
    return {
      db,
      today: nowIn(db.settings.clinic.timezone).date,
      paid: paidByAppointment(db),
      patient: (id: string) => patients.get(id),
      doctor: (id: string) => doctors.get(id),
      patientName: (id: string) => patients.get(id)?.name ?? "Removed patient",
      doctorName: (id: string) => doctors.get(id)?.name ?? "Unassigned",
      staffName: (id: string) => staff.get(id)?.name ?? "Unassigned",
      money: (n: number) => money(n, db.settings.clinic.currency),
      date: formatDate,
      doctorOptions: db.doctors.map((d) => ({ value: d.id, label: d.name })),
      staffOptions: db.staff.filter((s) => s.status === "Active").map((s) => ({ value: s.id, label: `${s.name} · ${s.role}` })),
    };
  }, [db]);
}
