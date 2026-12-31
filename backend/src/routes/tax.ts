import { Router } from 'express';
import { z } from 'zod';
import { query, withAudit } from '../db/pool';
import { requireAuth, requireRole } from '../middleware/auth';
import { calculateTax } from '../services/taxCalculation';

const router = Router();

// POST /api/tax/assess/:propertyId  (assessor/admin)
const assessSchema = z.object({ financial_year: z.string().regex(/^\d{4}-\d{4}$/) });

router.post('/assess/:propertyId', requireAuth, requireRole('assessor', 'admin'), async (req, res) => {
  const parsed = assessSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });

  const { rows } = await query(
    `SELECT p.built_up_area, p.usage_type, COALESCE(z.rate_factor,1.0) AS zone_rate_factor
       FROM properties p LEFT JOIN zones z ON z.zone_id = p.zone_id
      WHERE p.property_id = $1`,
    [req.params.propertyId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Property not found' });

  const tax = calculateTax({
    builtUpArea: Number(rows[0].built_up_area ?? 0),
    usageType: rows[0].usage_type,
    zoneRateFactor: Number(rows[0].zone_rate_factor),
  });

  // audit trigger picks up the user from the JWT claims we publish in the tx
  const out = await withAudit(req.rawClaims!, async (c) => {
    const r = await c.query(
      `INSERT INTO tax_assessment (property_id, financial_year, tax_amount, status)
       VALUES ($1,$2,$3,'unpaid')
       ON CONFLICT (property_id, financial_year)
       DO UPDATE SET tax_amount = EXCLUDED.tax_amount
       RETURNING assessment_id, tax_amount`,
      [req.params.propertyId, parsed.data.financial_year, tax]
    );
    return r.rows[0];
  });
  res.json(out);
});

// POST /api/tax/pay/:assessmentId  (assessor/admin)
const paySchema = z.object({
  amount: z.number().positive(),
  mode: z.string().max(30).optional(),
  receipt_no: z.string().max(50).optional(),
});

router.post('/pay/:assessmentId', requireAuth, requireRole('assessor', 'admin'), async (req, res) => {
  const parsed = paySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid input' });

  await withAudit(req.rawClaims!, async (c) => {
    await c.query(
      `INSERT INTO payments (assessment_id, amount, mode, receipt_no) VALUES ($1,$2,$3,$4)`,
      [req.params.assessmentId, parsed.data.amount, parsed.data.mode, parsed.data.receipt_no]
    );
    await c.query(
      `UPDATE tax_assessment t SET
          paid_amount = sub.total,
          status = CASE WHEN sub.total >= t.tax_amount THEN 'paid'
                        WHEN sub.total > 0 THEN 'partial' ELSE 'unpaid' END
       FROM (SELECT assessment_id, SUM(amount) AS total FROM payments
             WHERE assessment_id = $1 GROUP BY assessment_id) sub
       WHERE t.assessment_id = $1 AND t.assessment_id = sub.assessment_id`,
      [req.params.assessmentId]
    );
  });
  res.json({ ok: true });
});

export default router;
