const express = require('express');
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const InventoryItem = require('../models/InventoryItem');

const router = express.Router();

router.get('/summary', async (req, res) => {
  const userId = new mongoose.Types.ObjectId(req.userId);
  const threshold = Math.max(
    0,
    parseInt(req.query.lowStockThreshold ?? process.env.LOW_STOCK_THRESHOLD ?? '5', 10) || 5
  );

  const [agg, inventoryCount, lowStockItems] = await Promise.all([
    Transaction.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
    InventoryItem.countDocuments({ userId }),
    InventoryItem.find({ userId, quantity: { $lte: threshold } })
      .sort({ quantity: 1 })
      .limit(10)
      .select('itemName quantity price supplier')
      .lean(),
  ]);

  let incomeTotal = 0;
  let expenseTotal = 0;
  for (const row of agg) {
    if (row._id === 'credit') incomeTotal = row.total;
    if (row._id === 'debit') expenseTotal = row.total;
  }
  const net = incomeTotal - expenseTotal;

  res.json({
    incomeTotal,
    expenseTotal,
    net,
    inventoryCount,
    lowStockThreshold: threshold,
    lowStockCount: await InventoryItem.countDocuments({ userId, quantity: { $lte: threshold } }),
    lowStockItems: lowStockItems.map((i) => ({
      id: i._id,
      itemName: i.itemName,
      quantity: i.quantity,
      price: i.price,
      supplier: i.supplier,
    })),
  });
});

module.exports = router;
