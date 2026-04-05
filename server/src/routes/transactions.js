const express = require('express');
const { z } = require('zod');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');

const router = express.Router();

const createSchema = z.object({
  date: z.coerce.date(),
  description: z.string().min(1).max(2000),
  amount: z.coerce.number().nonnegative(),
  type: z.enum(['debit', 'credit']),
  category: z.string().min(1).max(200),
});

const updateSchema = createSchema.partial();

router.get('/', async (req, res) => {
  const userId = req.userId;
  const { from, to, page = '1', limit = '50' } = req.query;
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const filter = { userId };
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) filter.date.$lte = new Date(to);
  }
  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ date: -1 })
      .skip((p - 1) * l)
      .limit(l)
      .lean(),
    Transaction.countDocuments(filter),
  ]);
  res.json({
    items: items.map((t) => ({
      id: t._id,
      date: t.date,
      description: t.description,
      amount: t.amount,
      type: t.type,
      category: t.category,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    })),
    total,
    page: p,
    limit: l,
  });
});

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  const doc = await Transaction.create({
    ...parsed.data,
    userId: req.userId,
  });
  res.status(201).json({
    id: doc._id,
    date: doc.date,
    description: doc.description,
    amount: doc.amount,
    type: doc.type,
    category: doc.category,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  });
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
  const doc = await Transaction.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { $set: parsed.data },
    { new: true }
  );
  if (!doc) {
    return res.status(404).json({ message: 'Transaction not found' });
  }
  res.json({
    id: doc._id,
    date: doc.date,
    description: doc.description,
    amount: doc.amount,
    type: doc.type,
    category: doc.category,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  });
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const result = await Transaction.deleteOne({ _id: req.params.id, userId: req.userId });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: 'Transaction not found' });
  }
  res.status(204).send();
});

module.exports = router;
