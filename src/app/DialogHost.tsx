import { useCallback, useMemo, useState, type ReactNode } from "react";
import { DialogContext, type DialogRequest } from "./actions";
import { AppointmentDrawer, LeadDrawer, StaffDrawer } from "./drawers";
import { BookingWizard } from "./forms/BookingWizard";
import { DoctorForm } from "./forms/DoctorForm";
import { PatientForm } from "./forms/PatientForm";
import { ExpenseForm, NewLeadForm, PaymentForm, RecordForm, StaffForm } from "./forms/SimpleForms";

function render(r: DialogRequest) {
  switch (r.kind) {
    case "patient": return <PatientForm {...r} />;
    case "doctor": return <DoctorForm id={r.id} />;
    case "booking": return <BookingWizard {...r} />;
    case "appointment": return <AppointmentDrawer id={r.id} />;
    case "payment": return <PaymentForm {...r} />;
    case "expense": return <ExpenseForm id={r.id} />;
    case "staff": return <StaffForm id={r.id} />;
    case "staffProfile": return <StaffDrawer id={r.id} />;
    case "lead": return <LeadDrawer id={r.id} />;
    case "newLead": return <NewLeadForm />;
    case "record": return <RecordForm patientId={r.patientId} id={r.id} />;
  }
}

/** Dialogs stack, so e.g. "New patient" can open on top of a booking. Changing page closes them all. */
export function DialogHost({ path, children }: { path: string; children: ReactNode }) {
  const [state, setState] = useState<{ path: string; stack: { key: number; request: DialogRequest }[] }>({ path, stack: [] });
  if (state.path !== path) setState({ path, stack: [] });

  const open = useCallback((request: DialogRequest) => setState((s) => ({ ...s, stack: [...s.stack, { key: Date.now() + Math.random(), request }] })), []);
  const close = useCallback(() => setState((s) => ({ ...s, stack: s.stack.slice(0, -1) })), []);
  const replace = useCallback((request: DialogRequest) => setState((s) => ({ ...s, stack: [...s.stack.slice(0, -1), { key: Date.now() + Math.random(), request }] })), []);
  const api = useMemo(() => ({ open, close, replace }), [open, close, replace]);

  return (
    <DialogContext.Provider value={api}>
      {children}
      {state.stack.map(({ key, request }) => <div key={key}>{render(request)}</div>)}
    </DialogContext.Provider>
  );
}
