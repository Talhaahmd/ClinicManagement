import { createContext, useContext } from "react";

/** Every form and drawer in the app can be opened from anywhere. */
export type DialogRequest =
  | { kind: "patient"; id?: string; leadId?: string; thenBook?: boolean; onSaved?: (id: string) => void }
  | { kind: "doctor"; id?: string }
  | { kind: "booking"; patientId?: string; doctorId?: string; date?: string; time?: string; editId?: string }
  | { kind: "appointment"; id: string }
  | { kind: "payment"; patientId?: string; appointmentId?: string; id?: string }
  | { kind: "expense"; id?: string }
  | { kind: "staff"; id?: string }
  | { kind: "staffProfile"; id: string }
  | { kind: "lead"; id: string }
  | { kind: "newLead" }
  | { kind: "record"; patientId: string; id?: string };

export type Dialogs = {
  open: (request: DialogRequest) => void;
  /** Swap the top dialog for another. */
  replace: (request: DialogRequest) => void;
  close: () => void;
};

export const DialogContext = createContext<Dialogs>({ open: () => {}, replace: () => {}, close: () => {} });
export const useDialogs = () => useContext(DialogContext);
