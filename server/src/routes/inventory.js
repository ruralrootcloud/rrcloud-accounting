const express = require('express');
const { z } = require('zod');
const mongoose = require('mongoose');
const InventoryItem = require('../models/InventoryItem');

const router = express.Router();

const createSchema = z.object({
  itemName: z.string().min(1).max(500),
  quantity: z.coerce.number().nonnegative(),
  price: z.coerce.number().nonnegative(),
  supplier: z.string().max(500).optional().default(''),
});

const updateSchema = createSchema.partial();

router.get('/', async (req, res) => {
  const items = await InventoryItem.find({ userId: req.userId }).sort({ updatedAt: -1 }).lean();
  res.json({
    items: items.map((i) => ({
      id: i._id,
      itemName: i.itemName,
      quantity: i.quantity,
      price: i.price,
      supplier: i.supplier,
      updatedAt: i.updatedAt,
    })),
  });
});

router.post('/', async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: 'Validation failed', errors: parsed.error.flatten() });
  }
  const doc = await InventoryItem.create({
    ...parsed.data,
    userId: req.userId,
  });
  res.status(201).json({
    id: doc._id,
    itemName: doc.itemName,
    quantity: doc.quantity,
    price: doc.price,
    supplier: doc.supplier,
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
  const doc = await InventoryItem.findOneAndUpdate(
    { _id: req.params.id, userId: req.userId },
    { $set: parsed.data },
    { new: true }
  );
  if (!doc) {
    return res.status(404).json({ message: 'Item not found' });
  }
  res.json({
    id: doc._id,
    itemName: doc.itemName,
    quantity: doc.quantity,
    price: doc.price,
    supplier: doc.supplier,
    updatedAt: doc.updatedAt,
  });
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid id' });
  }
  const result = await InventoryItem.deleteOne({ _id: req.params.id, userId: req.userId });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: 'Item not found' });
  }
  res.status(204).send();
});

module.exports = router;
