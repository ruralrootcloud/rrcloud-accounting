const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDb } = require('./db');
const User = require('./models/User');
const Transaction = require('./models/Transaction');
const InventoryItem = require('./models/InventoryItem');

const DEMO_EMAIL = 'demo@rrcloud.local';
const DEMO_PASSWORD = 'demo123456';

async function seed() {
  await connectDb();

  let user = await User.findOne({ email: DEMO_EMAIL });
  if (!user) {
    const hashed = await bcrypt.hash(DEMO_PASSWORD, 10);
    user = await User.create({
      name: 'Demo User',
      email: DEMO_EMAIL,
      password: hashed,
      role: 'user',
    });
    console.log(`Created demo user: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else {
    console.log(`Demo user already exists (${DEMO_EMAIL}), reusing for seed data`);
  }

  const txCount = await Transaction.countDocuments({ userId: user._id });
  if (txCount === 0) {
    const now = new Date();
    const day = (offset) => {
      const d = new Date(now);
      d.setDate(d.getDate() - offset);
      return d;
    };
    await Transaction.insertMany([
      {
        date: day(0),
        description: 'Cash sale — stationery',
        amount: 450,
        type: 'credit',
        category: 'Sales',
        userId: user._id,
      },
      {
        date: day(1),
        description: 'Office supplies purchase',
        amount: 1200,
        type: 'debit',
        category: 'Expense',
        userId: user._id,
      },
      {
        date: day(2),
        description: 'Client payment — invoice #1042',
        amount: 8500,
        type: 'credit',
        category: 'Sales',
        userId: user._id,
      },
      {
        date: day(3),
        description: 'Utility bill',
        amount: 2100,
        type: 'debit',
        category: 'Utilities',
        userId: user._id,
      },
    ]);
    console.log('Inserted sample transactions');
  } else {
    console.log('Transactions already present for demo user, skipping');
  }

  const invCount = await InventoryItem.countDocuments({ userId: user._id });
  if (invCount === 0) {
    await InventoryItem.insertMany([
      {
        itemName: 'A4 paper (ream)',
        quantity: 24,
        price: 280,
        supplier: 'Paper Mart',
        userId: user._id,
      },
      {
        itemName: 'Blue ballpoint pens (box)',
        quantity: 3,
        price: 150,
        supplier: 'Stationery World',
        userId: user._id,
      },
      {
        itemName: 'USB-C cables',
        quantity: 12,
        price: 199,
        supplier: 'Tech Supplies Co.',
        userId: user._id,
      },
    ]);
    console.log('Inserted sample inventory items');
  } else {
    console.log('Inventory already present for demo user, skipping');
  }

  console.log('Seed finished.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
