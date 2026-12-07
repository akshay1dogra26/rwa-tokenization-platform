const express = require("express");
const router = express.Router();
const auth = require("../middleware/authMiddleware");
const { createKycSession, handleWebhook } = require("../controllers/diditController");

router.post("/webhook", handleWebhook);
router.post("/session", auth, createKycSession);

module.exports = router
