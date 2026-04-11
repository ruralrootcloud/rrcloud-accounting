const express = require('express');
const { z } = require('zod');
const mongoose = require('mongoose');
const Borrower = require('../models/Borrower');
const BorrowerRepayment = require('../models/BorrowerRepayment');

const router = express.Router();

const phoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(30)
  .regex(/^[\d+\s().-]+$/, 'Phone may only contain digits, spaces, and + ( ) . -');

const createSchema = z.object({
  place: z.string().trim().min(1).max(500),
  name: z.string().trim().min(1).max(500),
  phone: phoneSchema,
  amount: z.coerce.number().nonnegative(),
  remark: z.string().trim().max(2000).optional().default(''),
});

const updateSchema = createSchema.partial();

const repaymentCreateSchema = z.object({
  amount: z.coerce.number().positive(),
  remark: z.string().trim().max(2000).optional().default(''),
});

const repaymentUpdateSchema = z
  .object({
    amount: z.coerce.number().positive(),
    remark: z.string().trim().max(2000),
  })
  .partial()
  .refine((d) => d.amount !== undefined || d.remark !== undefined, {
    message: 'Provide amount and/or remark',
  });

/** Repay across all loan entries for a place+name, oldest loan first (FIFO by createdAt). */
const groupRepaySchema = z.object({
  place: z.string().trim().min(1).max(500),
  name: z.string().trim().min(1).max(500),
  amount: z.coerce.number().positive(),
  remark: z.string().trim().max(2000).optional().default(''),
});

function mapBorrower(doc, totalRepaid) {
  const loan = doc.amount ?? 0;
  const repaid = totalRepaid ?? 0;
  const outstanding = Math.max(0, loan - repaid);
  return {
    id: doc._id,
    place: doc.place,
    name: doc.name,
    phone: doc.phone,
    amount: loan,
    remark: doc.remark ?? '',
    totalRepaid: repaid,
    outstanding,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

async function repaidTotalsByBorrowerId(userId, borrowerIds) {
  if (borrowerIds.length === 0) return new Map();
  const rows = await BorrowerRepayment.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        borrowerId: { $in: borrowerIds },
      },
    },
    { $group: { _id: '$borrowerId', total: { $sum: '$amount' } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.total]));
}

router.get('/aggregate', async (req, res) => {
  const borrowers = await Borrower.find({ userId: req.userId }).sort({ place: 1, name: 1 }).lean();
  const ids = borrowers.map((b) => b._id);
  const repMap = await repaidTotalsByBorrowerId(req.userId, ids);

  const groupMap = new Map();
  for (const b of borrowers) {
    const loan = b.amount ?? 0;
    const repaid = repMap.get(String(b._id)) ?? 0;
    const outstanding = Math.max(0, loan - repaid);
    const key = `${b.place.trim()}\u0000${b.name.trim()}`;
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        place: b.place.trim(),
        name: b.name.trim(),
        loanEntryCount: 0,
        totalLoaned: 0,
        totalRepaid: 0,
        outstanding: 0,
        loans: [],
      });
    }
    const g = groupMap.get(key);
    g.loanEntryCount += 1;
    g.totalLoaned += loan;
    g.totalRepaid += repaid;
    g.outstanding += outstanding;
    g.loans.push({
      id: b._id,
      phone: b.phone,
      amount: loan,
      remark: b.remark ?? '',
      totalRepaid: repaid,
      outstanding,
      createdAt: b.createdAt,
    });
  }

  for (const g of groupMap.values()) {
    g.loans.sort((a, b) => {
      if (b.outstanding !== a.outstanding) return b.outstanding - a.outstanding;
      return new Date(a.createdAt) - new Date(b.createdAt);
    });
  }

  const groups = Array.from(groupMap.values()).sort((a, b) => {
    const p = a.place.localeCompare(b.place, undefined, { sensitivity: 'base' });
    if (p !== 0) return p;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  });

  res.json({ groups });
});

/** All repayment rows for the current user (newest first), with borrower place/name. */
router.get('/repayments', async (req, res) => {
  const items = await BorrowerRepayment.find({ userId: req.userId }).sort({ createdAt: -1 }).lean();
  const borrowerIds = [...new Set(items.map((i) => String(i.borrowerId)))];
  const borrowers =
    borrowerIds.length === 0
      ? []
      : await Borrower.find({ _id: { $in: borrowerIds }, userId: req.userId }).select('place name').lean();
  const bMap = new Map(borrowers.map((b) => [String(b._id), b]));
  res.json({
    repayments: items.map((r) => {
      const b = bMap.get(String(r.borrowerId));
      return {
        id: r._id,
        borrowerId: r.borrowerId,
        place: b?.place ?? '',
        name: b?.name ?? '',
        amount: r.amount,
        remark: r.remark ?? '',
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      };
    }),
  });
});

router.post('/group-repay', async (req, res) => {
  const parsed = groupRepaySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  const place = parsed.data.place.trim();
  const name = parsed.data.name.trim();
  let remaining = parsed.data.amount;
  const remark = parsed.data.remark;

  const matches = await Borrower.find({ userId: req.userId }).sort({ createdAt: 1 }).lean();
  const rows = matches.filter((b) => b.place.trim() === place && b.name.trim() === name);
  if (rows.length === 0) {
    return res.status(404).json({ message: 'No loans for this place and name' });
  }

  const ids = rows.map((b) => b._id);
  const repMap = await repaidTotalsByBorrowerId(req.userId, ids);
  const applied = [];

  for (const b of rows) {
    if (remaining <= 0) break;
    const loan = b.amount ?? 0;
    let repaid = repMap.get(String(b._id)) ?? 0;
    const outstanding = Math.max(0, loan - repaid);
    if (outstanding <= 0) continue;
    const chunk = Math.min(remaining, outstanding);
    await BorrowerRepayment.create({
      borrowerId: b._id,
      userId: req.userId,
      amount: chunk,
      remark,
    });
    applied.push({ borrowerId: b._id, amount: chunk });
    repMap.set(String(b._id), repaid + chunk);
    remaining -= chunk;
  }

  if (applied.length === 0) {
    return res.status(400).json({ message: 'Nothing to repay — all loans in this group are settled' });
  }

  res.status(201).json({
    applied,
    remainingCash: remaining,
    message:
      remaining > 0
        ? 'Payment applied; extra amount left (no further outstanding in this group)'
        : 'Payment applied',
  });
});

router.get('/', async (req, res) => {
  const docs = await Borrower.find({ userId: req.userId }).sort({ updatedAt: -1 }).lean();
  const ids = docs.map((d) => d._id);
  const repMap = await repaidTotalsByBorrowerId(req.userId, ids);
  res.json({
    borrowers: docs.map((b) => mapBorrower(b, repMap.get(String(b._id)) ?? 0)),
  });
});

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  const doc = await Borrower.create({
    ...parsed.data,
    userId: req.userId,
  });
  const repMap = await repaidTotalsByBorrowerId(req.userId, [doc._id]);
  res.status(201).json(mapBorrower(doc.toObject(), repMap.get(String(doc._id)) ?? 0));
});

router.get('/:id/repayments', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const borrower = await Borrower.findOne({ _id: req.params.id, userId: req.userId }).lean();
  if (!borrower) {
    return res.status(404).json({ message: 'Borrower not found' });
  }
  const items = await BorrowerRepayment.find({ borrowerId: borrower._id, userId: req.userId })
    .sort({ createdAt: -1 })
    .lean();
  res.json({
    repayments: items.map((r) => ({
      id: r._id,
      amount: r.amount,
      remark: r.remark,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  });
});

router.post('/:id/repayments', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const parsed = repaymentCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  const borrower = await Borrower.findOne({ _id: req.params.id, userId: req.userId });
  if (!borrower) {
    return res.status(404).json({ message: 'Borrower not found' });
  }
  const doc = await BorrowerRepayment.create({
    borrowerId: borrower._id,
    userId: req.userId,
    amount: parsed.data.amount,
    remark: parsed.data.remark,
  });
  res.status(201).json({
    id: doc._id,
    amount: doc.amount,
    remark: doc.remark,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  });
});

router.patch('/:id/repayments/:repaymentId', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.repaymentId)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const parsed = repaymentUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  const borrower = await Borrower.findOne({ _id: req.params.id, userId: req.userId }).lean();
  if (!borrower) {
    return res.status(404).json({ message: 'Borrower not found' });
  }
  const existing = await BorrowerRepayment.findOne({
    _id: req.params.repaymentId,
    borrowerId: borrower._id,
    userId: req.userId,
  });
  if (!existing) {
    return res.status(404).json({ message: 'Repayment not found' });
  }
  const loan = borrower.amount ?? 0;
  if (parsed.data.amount !== undefined) {
    const others = await BorrowerRepayment.aggregate([
      {
        $match: {
          borrowerId: borrower._id,
          userId: new mongoose.Types.ObjectId(req.userId),
          _id: { $ne: existing._id },
        },
      },
      { $group: { _id: null, sum: { $sum: '$amount' } } },
    ]);
    const otherSum = others[0]?.sum ?? 0;
    const maxAmount = loan - otherSum;
    if (parsed.data.amount > maxAmount + 1e-9) {
      return res.status(400).json({
        message: 'Amount would exceed what is owed on this loan line',
      });
    }
  }
  if (parsed.data.amount !== undefined) existing.amount = parsed.data.amount;
  if (parsed.data.remark !== undefined) existing.remark = parsed.data.remark;
  await existing.save();
  res.json({
    id: existing._id,
    borrowerId: existing.borrowerId,
    amount: existing.amount,
    remark: existing.remark,
    createdAt: existing.createdAt,
    updatedAt: existing.updatedAt,
  });
});

router.delete('/:id/repayments/:repaymentId', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.repaymentId)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const borrower = await Borrower.findOne({ _id: req.params.id, userId: req.userId }).lean();
  if (!borrower) {
    return res.status(404).json({ message: 'Borrower not found' });
  }
  const result = await BorrowerRepayment.deleteOne({
    _id: req.params.repaymentId,
    borrowerId: borrower._id,
    userId: req.userId,
  });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: 'Repayment not found' });
  }
  res.status(204).send();
});

router.put('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  if (Object.keys(parsed.data).length === 0) {
    return res.status(400).json({ message: 'No fields to update' });
  }
  const doc = await Borrower.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { $set: parsed.data },
    { new: true }
  );
  if (!doc) {
    return res.status(404).json({ message: 'Borrower not found' });
  }
  const repMap = await repaidTotalsByBorrowerId(req.userId, [doc._id]);
  res.json(mapBorrower(doc.toObject(), repMap.get(String(doc._id)) ?? 0));
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const borrower = await Borrower.findOne({ _id: req.params.id, userId: req.userId });
  if (!borrower) {
    return res.status(404).json({ message: 'Borrower not found' });
  }
  await BorrowerRepayment.deleteMany({ borrowerId: borrower._id, userId: req.userId });
  await Borrower.deleteOne({ _id: borrower._id, userId: req.userId });
  res.status(204).send();
});

module.exports = router;
