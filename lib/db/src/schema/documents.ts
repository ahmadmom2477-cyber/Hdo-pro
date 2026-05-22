import { pgTable, serial, text, integer, timestamp, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";
import { companiesTable } from "./companies";

export const documentTypeEnum = ["passport", "visa", "work_permit", "emirates_id", "labour_card", "medical", "insurance", "other"] as const;

export const documentsTable = pgTable("documents", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => employeesTable.id, { onDelete: "cascade" }),
  companyId: integer("company_id").references(() => companiesTable.id, { onDelete: "cascade" }),
  documentName: text("document_name").notNull(),
  documentType: text("document_type").notNull(),
  expiryDate: date("expiry_date").notNull(),
  fileUrl: text("file_url"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDocumentSchema = createInsertSchema(documentsTable)
  .omit({ id: true, createdAt: true })
  .refine((d) => d.employeeId != null || d.companyId != null, {
    message: "Either employeeId or companyId must be provided",
  });

export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documentsTable.$inferSelect;
