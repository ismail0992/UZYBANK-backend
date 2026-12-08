const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.post('/', controller.applyForLoan);
router.get('/', controller.listLoans);
module.exports = router;
