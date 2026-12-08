const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.get('/me', controller.me);
router.post('/deposit', controller.deposit);
router.post('/withdraw', controller.withdraw);
module.exports = router;
