const {
  DIDIT_API_KEY,
  DIDIT_WORKFLOW_ID,
  DIDIT_WEBHOOK_SECRET,
  DIDIT_CALLBACK_URL,
  DIDIT_API_BASE,
} = process.env

module.exports = {
  apiKey: DIDIT_API_KEY,
  workflowId: DIDIT_WORKFLOW_ID,
  webhookSecret: DIDIT_WEBHOOK_SECRET,
  callbackUrl: DIDIT_CALLBACK_URL || null,
  apiBase: DIDIT_API_BASE || "https://verification.didit.me/v3",
}
