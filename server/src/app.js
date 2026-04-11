const express = require('express');
const cors = require('cors');
const { authMiddleware } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const transactionRoutes = require('./routes/transactions');
const inventoryRoutes = require('./routes/inventory');
const borrowerRoutes = require('./routes/borrowers');
const dashboardRoutes = require('./routes/dashboard');

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/transactions', authMiddleware, transactionRoutes);
app.use('/api/inventory', authMiddleware, inventoryRoutes);
app.use('/api/borrowers', authMiddleware, borrowerRoutes);
app.use('/api/dashboard', authMiddleware, dashboardRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Internal server error' });
});

module.exports = app;
