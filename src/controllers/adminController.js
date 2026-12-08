const mongoose = require("mongoose");
const User = require("../models/User");
const Account = require("../models/Account");
const Loan = require("../models/Loan");
const { financialOperation, addTransaction, displayAmount, CURRENCY } = require("../utils/banking");

const httpError = (message, status) => Object.assign(new Error(message), { status });

exports.listUsers = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const users = await User.find().select("name email accountNumber role createdAt").sort({ createdAt: -1 }).limit(limit).lean();
    const accounts = await Account.find({ user: { $in: users.map((user) => user._id) } }).select("user balanceMinor currency").lean();
    const byUser = new Map(accounts.map((account) => [String(account.user), account]));
    res.json(users.map((user) => {
      const account = byUser.get(String(user._id));
      return { id: user._id, name: user.name, email: user.email, accountNumber: user.accountNumber, role: user.role || "user", balance: account ? displayAmount(account.balanceMinor) : null, currency: account?.currency || CURRENCY(), createdAt: user.createdAt };
    }));
  } catch (error) { next(error); }
};

exports.setUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) throw httpError("Invalid user ID", 400);
    if (!['user', 'admin'].includes(role)) throw httpError("Role must be user or admin", 422);
    if (String(req.user.id) === req.params.id && role !== "admin") throw httpError("You cannot remove your own admin role", 400);
    const user = await User.findById(req.params.id);
    if (!user) throw httpError("User not found", 404);
    if (user.role === "admin" && role === "user") {
      const admins = await User.countDocuments({ role: "admin" });
      if (admins <= 1) throw httpError("Cannot demote the last admin", 400);
    }
    user.role = role;
    await user.save();
    res.json({ id: user.id, name: user.name, email: user.email, role: user.role });
  } catch (error) { next(error); }
};

exports.listLoans = async (req, res, next) => {
  try {
    const allowed = ["pending_review", "approved", "declined"];
    const filter = req.query.status ? { status: req.query.status } : {};
    if (filter.status && !allowed.includes(filter.status)) throw httpError("Invalid loan status filter", 422);
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const loans = await Loan.find(filter).populate("user", "name email accountNumber").populate("reviewedBy", "name email").sort({ createdAt: -1 }).limit(limit).lean();
    res.json(loans.map((loan) => ({ id: loan._id, applicant: loan.user, amount: displayAmount(loan.amountMinor), currency: CURRENCY(), termMonths: loan.termMonths, purpose: loan.purpose, status: loan.status, reviewedBy: loan.reviewedBy || null, reviewedAt: loan.reviewedAt || null, createdAt: loan.createdAt })));
  } catch (error) { next(error); }
};

exports.reviewLoan = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw httpError("Invalid loan ID", 400);
    const { decision } = req.body;
    if (!["approved", "declined"].includes(decision)) throw httpError("Decision must be approved or declined", 422);
    const result = await financialOperation(async (session) => {
      const loan = await Loan.findOne({ _id: req.params.id, status: "pending_review" }).session(session);
      if (!loan) throw httpError("Pending loan not found; it may already have been reviewed", 404);
      let transaction = null;
      if (decision === "approved") {
        const account = await Account.findOneAndUpdate({ user: loan.user }, { $inc: { balanceMinor: loan.amountMinor } }, { new: true, session });
        if (!account) throw httpError("Applicant account not found", 404);
        transaction = await addTransaction(session, account.id, "loan_disbursement", loan.amountMinor, { loanId: String(loan.id), approvedBy: String(req.user.id), simulated: true });
      }
      loan.status = decision;
      loan.reviewedBy = req.user.id;
      loan.reviewedAt = new Date();
      await loan.save({ session });
      const account = decision === "approved" ? await Account.findOne({ user: loan.user }).session(session) : null;
      return { loan, account, transaction };
    });
    res.json({ id: result.loan.id, status: result.loan.status, reviewedAt: result.loan.reviewedAt, ...(result.transaction ? { disbursementReference: result.transaction.reference, applicantBalance: displayAmount(result.account.balanceMinor), currency: result.account.currency } : {}) });
  } catch (error) { next(error); }
};
