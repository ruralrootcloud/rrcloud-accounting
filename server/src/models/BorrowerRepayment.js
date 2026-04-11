const mongoose = require('mongoose');

/** Ledger rows for repayments: separate from {@link Borrower} loan entries. Each payment links to one loan via borrowerId. */
const borrowerRepaymentSchema = new mongoose.Schema(
  {
    borrowerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Borrower',
      required: true,
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    remark: { type: String, default: '', trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);

borrowerRepaymentSchema.index({ userId: 1, borrowerId: 1 });

module.exports = mongoose.model('BorrowerRepayment', borrowerRepaymentSchema);
