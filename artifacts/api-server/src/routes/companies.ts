import { Router } from "express";
import { db, companiesTable, employeesTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { CreateCompanyBody, UpdateCompanyBody } from "@workspace/api-zod";

const router = Router();

function formatCompany(c: {
  id: number;
  name: string;
  description: string | null;
  logoUrl: string | null;
  walletBalance: string;
  createdAt: Date;
  employeeCount: number;
}) {
  return {
    ...c,
    walletBalance: parseFloat(c.walletBalance),
    createdAt: c.createdAt.toISOString(),
  };
}

router.get("/companies", async (req, res) => {
  const companies = await db
    .select({
      id: companiesTable.id,
      name: companiesTable.name,
      description: companiesTable.description,
      logoUrl: companiesTable.logoUrl,
      walletBalance: companiesTable.walletBalance,
      createdAt: companiesTable.createdAt,
      employeeCount: sql<number>`cast(count(${employeesTable.id}) as int)`,
    })
    .from(companiesTable)
    .leftJoin(employeesTable, eq(companiesTable.id, employeesTable.companyId))
    .groupBy(companiesTable.id);

  return res.json(companies.map(formatCompany));
});

router.post("/companies", async (req, res) => {
  const parsed = CreateCompanyBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [company] = await db
    .insert(companiesTable)
    .values({ name: parsed.data.name, description: parsed.data.description, logoUrl: parsed.data.logoUrl })
    .returning();

  return res.status(201).json(formatCompany({ ...company, employeeCount: 0 }));
});

router.get("/companies/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const rows = await db
    .select({
      id: companiesTable.id,
      name: companiesTable.name,
      description: companiesTable.description,
      logoUrl: companiesTable.logoUrl,
      walletBalance: companiesTable.walletBalance,
      createdAt: companiesTable.createdAt,
      employeeCount: sql<number>`cast(count(${employeesTable.id}) as int)`,
    })
    .from(companiesTable)
    .leftJoin(employeesTable, eq(companiesTable.id, employeesTable.companyId))
    .groupBy(companiesTable.id)
    .where(eq(companiesTable.id, id));

  if (!rows.length) return res.status(404).json({ error: "Not found" });
  return res.json(formatCompany(rows[0]));
});

router.patch("/companies/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateCompanyBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [updated] = await db
    .update(companiesTable)
    .set(parsed.data)
    .where(eq(companiesTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(formatCompany({ ...updated, employeeCount: 0 }));
});

router.delete("/companies/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  await db.delete(companiesTable).where(eq(companiesTable.id, id));
  return res.status(204).send();
});

export default router;
