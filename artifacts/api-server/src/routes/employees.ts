import { Router } from "express";
import { db, employeesTable, companiesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateEmployeeBody, UpdateEmployeeBody, ListEmployeesQueryParams } from "@workspace/api-zod";

const router = Router();

router.get("/employees", async (req, res) => {
  const query = ListEmployeesQueryParams.safeParse(req.query);
  const companyId = query.success ? query.data.companyId : undefined;

  const rows = await db
    .select({
      id: employeesTable.id,
      companyId: employeesTable.companyId,
      companyName: companiesTable.name,
      firstName: employeesTable.firstName,
      lastName: employeesTable.lastName,
      position: employeesTable.position,
      nationality: employeesTable.nationality,
      passportNumber: employeesTable.passportNumber,
      email: employeesTable.email,
      phone: employeesTable.phone,
      photoUrl: employeesTable.photoUrl,
      createdAt: employeesTable.createdAt,
    })
    .from(employeesTable)
    .leftJoin(companiesTable, eq(employeesTable.companyId, companiesTable.id))
    .where(companyId ? eq(employeesTable.companyId, companyId) : undefined);

  return res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
});

router.post("/employees", async (req, res) => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [emp] = await db.insert(employeesTable).values(parsed.data).returning();
  const company = await db.select().from(companiesTable).where(eq(companiesTable.id, emp.companyId)).limit(1);

  return res.status(201).json({
    ...emp,
    companyName: company[0]?.name ?? null,
    createdAt: emp.createdAt.toISOString(),
  });
});

router.get("/employees/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const rows = await db
    .select({
      id: employeesTable.id,
      companyId: employeesTable.companyId,
      companyName: companiesTable.name,
      firstName: employeesTable.firstName,
      lastName: employeesTable.lastName,
      position: employeesTable.position,
      nationality: employeesTable.nationality,
      passportNumber: employeesTable.passportNumber,
      email: employeesTable.email,
      phone: employeesTable.phone,
      photoUrl: employeesTable.photoUrl,
      createdAt: employeesTable.createdAt,
    })
    .from(employeesTable)
    .leftJoin(companiesTable, eq(employeesTable.companyId, companiesTable.id))
    .where(eq(employeesTable.id, id))
    .limit(1);

  if (!rows.length) return res.status(404).json({ error: "Not found" });
  const r = rows[0];
  return res.json({ ...r, createdAt: r.createdAt.toISOString() });
});

router.patch("/employees/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid input" });

  const [updated] = await db
    .update(employeesTable)
    .set(parsed.data)
    .where(eq(employeesTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });
  const company = await db.select().from(companiesTable).where(eq(companiesTable.id, updated.companyId)).limit(1);

  return res.json({
    ...updated,
    companyName: company[0]?.name ?? null,
    createdAt: updated.createdAt.toISOString(),
  });
});

router.delete("/employees/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  await db.delete(employeesTable).where(eq(employeesTable.id, id));
  return res.status(204).send();
});

export default router;
