import { find, nextId, today, write } from "./database";
import type { Expense } from "./types";
import { isValidDate } from "./utils";

export const saveExpense = (input: Omit<Expense, "id">, id?: string) =>
  write((db) => {
    if (!input.name.trim()) throw new Error("Enter an expense name.");
    if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error("Enter a whole amount above zero.");
    if (!isValidDate(input.date) || input.date > today(db)) throw new Error("Expense date must be today or earlier.");
    if (id) Object.assign(find(db.expenses, id, "Expense"), input);
    else db.expenses.push({ ...input, id: nextId(db, "EXP") });
  });

export const deleteExpense = (id: string) =>
  write((db) => {
    find(db.expenses, id, "Expense");
    db.expenses = db.expenses.filter((e) => e.id !== id);
  });
