const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.get('/transactions', controller.transactions);
module.exports = router;
