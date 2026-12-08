const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.get('/rates', controller.rates);
router.get('/savings', controller.savings);
module.exports = router;
