const express = require('express');

const router = express.Router();
router.use('/auth', require('./src/routes/authRoutes'));

// All banking routes below require a valid bearer token.
router.use(require('./src/middleware/auth'));
router.use('/', require('./src/routes/accountRoutes'));
router.use('/', require('./src/routes/transactionRoutes'));
router.use('/transfers', require('./src/routes/transferRoutes'));
router.use('/', require('./src/routes/billRoutes'));
router.use('/', require('./src/routes/savingsRoutes'));
router.use('/fixed-deposits', require('./src/routes/fixedDepositRoutes'));
router.use('/loans', require('./src/routes/loanRoutes'));
router.use('/admin', require('./src/routes/adminRoutes'));

module.exports = router;
