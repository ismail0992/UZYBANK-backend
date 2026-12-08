const express = require("express");
const { requireAdmin } = require("../middleware/auth");
const controller = require("../controllers/adminController");

const router = express.Router();
router.use(requireAdmin);
router.get("/users", controller.listUsers);
router.patch("/users/:id/role", controller.setUserRole);
router.get("/loans", controller.listLoans);
router.patch("/loans/:id/review", controller.reviewLoan);
module.exports = router;
