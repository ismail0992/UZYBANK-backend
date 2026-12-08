const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.get('/billers', (_req, res) => res.json([
  { category: 'airtime' },
  { category: 'electricity' },
  { category: 'betting' },
]));
router.post('/bills/pay', controller.payBill);
module.exports = router;
