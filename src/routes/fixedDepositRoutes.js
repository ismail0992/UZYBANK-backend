const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.post('/', controller.openFixedDeposit);
router.get('/', controller.listFixedDeposits);
router.post('/:id/claim', controller.claimFixedDeposit);
module.exports = router;
