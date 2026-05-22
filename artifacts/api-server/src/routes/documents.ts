import { Router } from "express";
import { db, documentsTable, employeesTable, companiesTable } from "@workspace/db";
import { eq, and, or } from "drizzle-orm";
import { CreateDocumentBody, UpdateDocumentBody, ListDocumentsQueryParams } from "@workspace/api-zod";

const router = Router();

function getStatus(expiryDate: string): "active" | "expired" | "expiring_soon" {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return "expired";
  if (diffDays <= 30) return "expiring_soon";
  return "active";
}

function buildDocRow(r: {
  id: number;
  employeeId: number | null;
  companyId: number | null;
  documentName: string;
  documentType: string;
  expiryDate: string;
  fileUrl: string | null;
  notes: string | null;
  createdAt: Date;
  employeeFirstName?: string | null;
  employeeLastName?: string | null;
  empCompanyId?: number | null;
  companyName?: string | null;
}) {
  const employeeName =
    r.employeeFirstName && r.employeeLastName
      ? `${r.employeeFirstName} ${r.employeeLastName}`
      : null;

  const resolvedCompanyId = r.companyId ?? r.empCompanyId ?? null;

  return {
    id: r.id,
    employeeId: r.employeeId,
    employeeName,
    companyId: resolvedCompanyId,
    companyName: r.companyName ?? null,
    documentName: r.documentName,
    documentType: r.documentType,
    expiryDate: r.expiryDate,
    fileUrl: r.fileUrl,
    notes: r.notes,
    status: getStatus(r.expiryDate),
    createdAt: r.createdAt.toISOString(),
  };
}

router.get("/documents", async (req, res) => {
  const query = ListDocumentsQueryParams.safeParse(req.query);
  const { employeeId, companyId } = query.success ? query.data : {};

  const rows = await db
    .select({
      id: documentsTable.id,
      employeeId: documentsTable.employeeId,
      companyId: documentsTable.companyId,
      documentName: documentsTable.documentName,
      documentType: documentsTable.documentType,
      expiryDate: documentsTable.expiryDate,
      fileUrl: documentsTable.fileUrl,
      notes: documentsTable.notes,
      createdAt: documentsTable.createdAt,
      employeeFirstName: employeesTable.firstName,
      employeeLastName: employeesTable.lastName,
      empCompanyId: employeesTable.companyId,
      companyName: companiesTable.name,
    })
    .from(documentsTable)
    .leftJoin(employeesTable, eq(documentsTable.employeeId, employeesTable.id))
    .leftJoin(
      companiesTable,
      or(
        eq(documentsTable.companyId, companiesTable.id),
        eq(employeesTable.companyId, companiesTable.id)
      )
    )
    .where(
      employeeId
        ? eq(documentsTable.employeeId, employeeId)
        : companyId
        ? or(
            eq(documentsTable.companyId, companyId),
            eq(employeesTable.companyId, companyId)
          )
        : undefined
    );

  return res.json(rows.map(buildDocRow));
});

router.post("/documents", async (req, res) => {
  const parsed = CreateDocumentBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid input", details: parsed.error.format() });
  }

  const { employeeId, companyId, documentName, documentType, expiryDate, fileUrl, notes } = parsed.data;

  const [doc] = await db
    .insert(documentsTable)
    .values({ employeeId, companyId, documentName, documentType, expiryDate, fileUrl, notes })
    .returning();

  // Resolve employee and company info
  let employeeFirstName: string | null = null;
  let employeeLastName: string | null = null;
  let empCompanyId: number | null = null;
  let companyName: string | null = null;

  if (doc.employeeId) {
    const empRows = await db
      .select({ firstName: employeesTable.firstName, lastName: employeesTable.lastName, companyId: employeesTable.companyId })
      .from(employeesTable)
      .where(eq(employeesTable.id, doc.employeeId))
      .limit(1);
    if (empRows[0]) {
      employeeFirstName = empRows[0].firstName;
      employeeLastName = empRows[0].lastName;
      empCompanyId = empRows[0].companyId;
    }
  }

  const resolvedCompanyId = doc.companyId ?? empCompanyId;
  if (resolvedCompanyId) {
    const cRows = await db.select({ name: companiesTable.name }).from(companiesTable).where(eq(companiesTable.id, resolvedCompanyId)).limit(1);
    companyName = cRows[0]?.name ?? null;
  }

  return res.status(201).json(buildDocRow({
    ...doc,
    employeeFirstName,
    employeeLastName,
    empCompanyId,
    companyName,
  }));
});

router.get("/documents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const rows = await db
    .select({
      id: documentsTable.id,
      employeeId: documentsTable.employeeId,
      companyId: documentsTable.companyId,
      documentName: documentsTable.documentName,
      documentType: documentsTable.documentType,
      expiryDate: documentsTable.expiryDate,
      fileUrl: documentsTable.fileUrl,
      notes: documentsTable.notes,
      createdAt: documentsTable.createdAt,
      employeeFirstName: employeesTable.firstName,
      employeeLastName: employeesTable.lastName,
      empCompanyId: employeesTable.companyId,
      companyName: companiesTable.name,
    })
    .from(documentsTable)
    .leftJoin(employeesTable, eq(documentsTable.employeeId, employeesTable.id))
    .leftJoin(
      companiesTable,
      or(
        eq(documentsTable.companyId, companiesTable.id),
        eq(employeesTable.companyId, companiesTable.id)
      )
    )
    .where(eq(documentsTable.id, id))
    .limit(1);

  if (!rows.length) return res.status(404).json({ error: "Not found" });
  return res.json(buildDocRow(rows[0]));
});

router.patch("/documents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateDocumentBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [updated] = await db
    .update(documentsTable)
    .set(parsed.data)
    .where(eq(documentsTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });

  let employeeFirstName: string | null = null;
  let employeeLastName: string | null = null;
  let empCompanyId: number | null = null;
  let companyName: string | null = null;

  if (updated.employeeId) {
    const empRows = await db
      .select({ firstName: employeesTable.firstName, lastName: employeesTable.lastName, companyId: employeesTable.companyId })
      .from(employeesTable)
      .where(eq(employeesTable.id, updated.employeeId))
      .limit(1);
    if (empRows[0]) {
      employeeFirstName = empRows[0].firstName;
      employeeLastName = empRows[0].lastName;
      empCompanyId = empRows[0].companyId;
    }
  }

  const resolvedCompanyId = updated.companyId ?? empCompanyId;
  if (resolvedCompanyId) {
    const cRows = await db.select({ name: companiesTable.name }).from(companiesTable).where(eq(companiesTable.id, resolvedCompanyId)).limit(1);
    companyName = cRows[0]?.name ?? null;
  }

  return res.json(buildDocRow({
    ...updated,
    employeeFirstName,
    employeeLastName,
    empCompanyId,
    companyName,
  }));
});

router.delete("/documents/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
  await db.delete(documentsTable).where(eq(documentsTable.id, id));
  return res.status(204).send();
});

export default router;
