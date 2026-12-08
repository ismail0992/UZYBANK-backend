const Account = require("../models/Account"),
  User = require("../models/User"),
  Transaction = require("../models/Transaction"),
  FixedDeposit = require("../models/FixedDeposit"),
  Loan = require("../models/Loan");
const B = require("../utils/banking");
const fail = (m, s) => Object.assign(new Error(m), { status: s });
exports.me = async (q, r, n) => {
  try {
    const a = await Account.findOne({ user: q.user.id });
    if (!a) throw fail("Account not found", 404);
    r.json({
    id: q.user.id,
      name: q.user.name,
      email: q.user.email,
      accountNumber: q.user.accountNumber,
    role: q.user.role || "user",
      balance: B.displayAmount(a.balanceMinor),
      currency: a.currency,
    });
  } catch (e) {
    n(e);
  }
};
exports.transactions = async (q, r, n) => {
  try {
    const a = await Account.findOne({ user: q.user.id });
    const limit = Math.min(Math.max(Number(q.query.limit) || 50, 1), 100);
    const ts = await Transaction.find({ account: a.id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    r.json(
      ts.map((t) => ({
        reference: t.reference,
        type: t.type,
        amount: B.displayAmount(t.amountMinor),
        status: t.status,
        details: t.details,
        createdAt: t.createdAt,
      })),
    );
  } catch (e) {
    n(e);
  }
};
exports.deposit = async (q, r, n) => {
  try {
    const amount = B.amountToMinor(q.body.amount);
    const z = await B.financialOperation(async (s) => {
      const a = await Account.findOneAndUpdate(
        { user: q.user.id },
        { $inc: { balanceMinor: amount } },
        { new: true, session: s },
      );
      if (!a) throw fail("Account not found", 404);
      const t = await B.addTransaction(s, a.id, "deposit", amount, {
        source: "simulated",
      });
      return { a, t };
    });
    r.json({
      reference: z.t.reference,
      balance: B.displayAmount(z.a.balanceMinor),
      currency: B.CURRENCY(),
    });
  } catch (e) {
    n(e);
  }
};
exports.withdraw = async (q, r, n) => {
  try {
    const amount = B.amountToMinor(q.body.amount);
    const z = await B.financialOperation(async (s) => {
      const a = await Account.findOneAndUpdate(
        { user: q.user.id, balanceMinor: { $gte: amount } },
        { $inc: { balanceMinor: -amount } },
        { new: true, session: s },
      );
      if (!a) throw fail("Insufficient funds", 400);
      const t = await B.addTransaction(s, a.id, "withdrawal", -amount, {
        channel: "simulated",
      });
      return { a, t };
    });
    r.json({
      reference: z.t.reference,
      balance: B.displayAmount(z.a.balanceMinor),
      currency: B.CURRENCY(),
    });
  } catch (e) {
    n(e);
  }
};
exports.transfer = async (q, r, n) => {
  try {
    const { accountNumber, bankName, note = "" } = q.body,
      amount = B.amountToMinor(q.body.amount);
    if (
      typeof accountNumber !== "string" ||
      accountNumber.trim().length < 6 ||
      typeof note !== "string" ||
      note.length > 140
    )
      return r
        .status(422)
        .json({
          message: "Valid recipient account number and note are required",
        });
    const u = await User.findOne({
      accountNumber: accountNumber.trim().toUpperCase(),
    });
    if (!u && !bankName)
      return r
        .status(404)
        .json({
          message:
            "Recipient not found; bankName is required for simulated inter-bank transfer",
        });
    const z = await B.financialOperation(async (s) => {
      const a = await Account.findOneAndUpdate(
        {
          user: q.user.id,
          ...(u ? { _id: { $ne: u.id } } : {}),
          balanceMinor: { $gte: amount },
        },
        { $inc: { balanceMinor: -amount } },
        { new: true, session: s },
      );
      if (!a)
        throw fail("Insufficient funds or cannot transfer to own account", 400);
      const status = u ? "completed" : "pending";
      const t = await B.addTransaction(
        s,
        a.id,
        "transfer_out",
        -amount,
        {
          recipientAccount: accountNumber.trim().toUpperCase(),
          recipientName: u?.name || "",
          bankName: bankName || "UZYBANK",
          note,
          simulated: true,
        },
        status,
      );
      if (u) {
        const dest = await Account.findOneAndUpdate(
          { user: u.id },
          { $inc: { balanceMinor: amount } },
          { new: true, session: s },
        );
        if (!dest) throw fail("Recipient account not found", 404);
        await B.addTransaction(s, dest.id, "transfer_in", amount, {
          senderAccount: q.user.accountNumber,
          note,
        });
      }
      return { a, t, status };
    });
    r.json({
      reference: z.t.reference,
      status: z.status,
      balance: B.displayAmount(z.a.balanceMinor),
      currency: B.CURRENCY(),
      message:
        z.status === "pending"
          ? "Simulated inter-bank transfer queued; no bank provider was contacted"
          : "Transfer completed between UZYBANK prototype accounts",
    });
  } catch (e) {
    n(e);
  }
};
exports.cancelTransfer = async (q, r, n) => {
  try {
    const z = await B.financialOperation(async (s) => {
      const t = await Transaction.findOne({
        reference: q.params.reference,
        type: "transfer_out",
        status: "pending",
        account: {
          $in: await Account.find({ user: q.user.id }).distinct("_id"),
        },
      }).session(s);
      if (!t) throw fail("Pending transfer not found", 404);
      t.status = "cancelled";
      await t.save({ session: s });
      const amount = Math.abs(t.amountMinor);
      const a = await Account.findOneAndUpdate(
        { _id: t.account },
        { $inc: { balanceMinor: amount } },
        { new: true, session: s },
      );
      const refund = await B.addTransaction(
        s,
        a.id,
        "transfer_refund",
        amount,
        { originalReference: t.reference },
      );
      return { a, refund };
    });
    r.json({
      reference: z.refund.reference,
      status: "cancelled",
      balance: B.displayAmount(z.a.balanceMinor),
      currency: B.CURRENCY(),
    });
  } catch (e) {
    n(e);
  }
};
exports.payBill = async (q, r, n) => {
  try {
    const { category, provider, customerReference } = q.body,
      amount = B.amountToMinor(q.body.amount);
    if (
      !["airtime", "electricity", "betting"].includes(category) ||
      typeof provider !== "string" ||
      provider.trim().length < 2 ||
      typeof customerReference !== "string" ||
      customerReference.trim().length < 3
    )
      return r
        .status(422)
        .json({
          message:
            "category, provider, customerReference, and amount are required",
        });
    const z = await B.financialOperation(async (s) => {
      const a = await Account.findOneAndUpdate(
        { user: q.user.id, balanceMinor: { $gte: amount } },
        { $inc: { balanceMinor: -amount } },
        { new: true, session: s },
      );
      if (!a) throw fail("Insufficient funds", 400);
      const t = await B.addTransaction(s, a.id, "bill_payment", -amount, {
        category,
        provider: provider.trim(),
        customerReference: customerReference.trim(),
        simulated: true,
      });
      return { a, t };
    });
    r.json({
      reference: z.t.reference,
      status: "completed",
      balance: B.displayAmount(z.a.balanceMinor),
      currency: B.CURRENCY(),
      message: "Simulated payment; no biller was contacted",
    });
  } catch (e) {
    n(e);
  }
};
exports.rates = (_q, r) =>
  r.json({
    savingsAnnualRatePercent: B.SAVINGS_RATE,
    fixedDepositAnnualRatePercent: B.FIXED_RATE,
    currency: B.CURRENCY(),
    basis: "Sample prototype rates; simple interest",
  });
exports.savings = async (q, r, n) => {
  try {
    const a = await Account.findOne({ user: q.user.id });
    r.json({
      balance: B.displayAmount(a.balanceMinor),
      currency: a.currency,
      annualRatePercent: B.SAVINGS_RATE,
      note: "Informational sample rate; no savings interest is automatically credited",
    });
  } catch (e) {
    n(e);
  }
};
exports.openFixedDeposit = async (q, r, n) => {
  try {
    const amount = B.amountToMinor(q.body.amount),
      days = Number(q.body.termDays);
    if (!Number.isInteger(days) || days < 30 || days > 730)
      return r
        .status(422)
        .json({ message: "termDays must be an integer from 30 to 730" });
    const z = await B.financialOperation(async (s) => {
      const a = await Account.findOneAndUpdate(
        { user: q.user.id, balanceMinor: { $gte: amount } },
        { $inc: { balanceMinor: -amount } },
        { new: true, session: s },
      );
      if (!a) throw fail("Insufficient funds", 400);
      const maturityAt = new Date(Date.now() + days * 86400000);
      const [fd] = await FixedDeposit.create(
        [
          {
            user: q.user.id,
            account: a.id,
            principalMinor: amount,
            annualRatePercent: B.FIXED_RATE,
            termDays: days,
            maturityAt,
          },
        ],
        { session: s },
      );
      const t = await B.addTransaction(s, a.id, "fixed_deposit_open", -amount, {
        fixedDepositId: fd.id,
        termDays: days,
      });
      return { fd, t };
    });
    r.status(201).json({
      id: z.fd.id,
      reference: z.t.reference,
      principal: B.displayAmount(amount),
      estimatedInterest: B.displayAmount(
        Math.round((((amount * B.FIXED_RATE) / 100) * days) / 365),
      ),
      annualRatePercent: B.FIXED_RATE,
      termDays: days,
      maturityAt: z.fd.maturityAt,
      status: "active",
      currency: B.CURRENCY(),
    });
  } catch (e) {
    n(e);
  }
};
exports.listFixedDeposits = async (q, r, n) => {
  try {
    const rows = await FixedDeposit.find({ user: q.user.id })
      .sort({ createdAt: -1 })
      .lean();
    r.json(
      rows.map((x) => ({
        id: x._id,
        principal: B.displayAmount(x.principalMinor),
        annualRatePercent: x.annualRatePercent,
        termDays: x.termDays,
        maturityAt: x.maturityAt,
        status: x.status,
      })),
    );
  } catch (e) {
    n(e);
  }
};
exports.claimFixedDeposit = async (q, r, n) => {
  try {
    const z = await B.financialOperation(async (s) => {
      const fd = await FixedDeposit.findOne({
        _id: q.params.id,
        user: q.user.id,
        status: "active",
      }).session(s);
      if (!fd) throw fail("Active fixed deposit not found", 404);
      if (fd.maturityAt > new Date())
        throw fail("Fixed deposit has not matured yet", 400);
      const interest = Math.round(
          (((fd.principalMinor * fd.annualRatePercent) / 100) * fd.termDays) /
            365,
        ),
        sum = fd.principalMinor + interest;
      const a = await Account.findOneAndUpdate(
        { _id: fd.account },
        { $inc: { balanceMinor: sum } },
        { new: true, session: s },
      );
      fd.status = "matured";
      fd.claimedAt = new Date();
      await fd.save({ session: s });
      const t = await B.addTransaction(s, a.id, "fixed_deposit_maturity", sum, {
        fixedDepositId: fd.id,
        interestMinor: interest,
      });
      return { a, t, interest, sum };
    });
    r.json({
      reference: z.t.reference,
      principalAndInterest: B.displayAmount(z.sum),
      interest: B.displayAmount(z.interest),
      balance: B.displayAmount(z.a.balanceMinor),
      status: "matured",
      currency: B.CURRENCY(),
    });
  } catch (e) {
    n(e);
  }
};
exports.applyForLoan = async (q, r, n) => {
  try {
    const amount = B.amountToMinor(q.body.amount),
      months = Number(q.body.termMonths),
      purpose = q.body.purpose;
    if (
      !Number.isInteger(months) ||
      months < 1 ||
      months > 60 ||
      typeof purpose !== "string" ||
      purpose.trim().length < 5 ||
      purpose.length > 300
    )
      return r
        .status(422)
        .json({ message: "Valid termMonths (1-60) and purpose are required" });
    const x = await Loan.create({
      user: q.user.id,
      amountMinor: amount,
      termMonths: months,
      purpose: purpose.trim(),
    });
    r.status(201).json({
      id: x.id,
      amount: B.displayAmount(amount),
      termMonths: months,
      purpose: x.purpose,
      status: x.status,
      message: "Request is pending review; funds are not disbursed",
    });
  } catch (e) {
    n(e);
  }
};
exports.listLoans = async (q, r, n) => {
  try {
    const xs = await Loan.find({ user: q.user.id })
      .sort({ createdAt: -1 })
      .lean();
    r.json(
      xs.map((x) => ({
        id: x._id,
        amount: B.displayAmount(x.amountMinor),
        termMonths: x.termMonths,
        purpose: x.purpose,
        status: x.status,
        createdAt: x.createdAt,
      })),
    );
  } catch (e) {
    n(e);
  }
};
