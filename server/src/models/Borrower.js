const mongoose = require('mongoose');

const borrowerSchema = new mongoose.Schema(
  {
    place: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, default: 0, min: 0 },
    remark: { type: String, default: '', trim: true, maxlength: 2000 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Borrower', borrowerSchema);
