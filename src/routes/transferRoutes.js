const express = require('express');
const controller = require('../controllers/bankController');

const router = express.Router();
router.post('/', controller.transfer);
router.post('/:reference/cancel', controller.cancelTransfer);
module.exports = router;
