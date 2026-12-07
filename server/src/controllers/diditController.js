const crypto = require("crypto")
const mongoose = require("mongoose")
const User = require("../models/user")
const didit = require("../config/didit")

function shortenFloats(value) {
  if (Array.isArray(value)) return value.map(shortenFloats)
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, shortenFloats(child)]),
    )
  }
  return value
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys)
  if (value !== null && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((acc, key) => {
        acc[key] = sortKeys(value[key])
        return acc
      }, {})
  }
  return value
}

function canonicalJson(value) {
  return JSON.stringify(sortKeys(shortenFloats(value)))
}

function verifySignatureV2(body, signature, timestamp) {
  if (!didit.webhookSecret || !signature || !timestamp) return false

  const now = Math.floor(Date.now() / 1000)
  const seconds = Number(timestamp)
  if (!Number.isFinite(seconds) || Math.abs(now - seconds) > 300) {
    return false
  }

  const canonical = canonicalJson(body)
  const expected = crypto.createHmac("sha256", didit.webhookSecret).update(canonical, "utf8").digest("hex")
  const actual = Buffer.from(signature, "utf8")
  const expectedBuffer = Buffer.from(expected, "utf8")

  return expectedBuffer.length === actual.length && crypto.timingSafeEqual(expectedBuffer, actual)
}

async function createKycSession(req, res) {
  try {
    const user = await User.findById(req.user.id)
    if (!user) return res.status(404).json({ error: "user not found" })
    if (!didit.apiKey || !didit.workflowId) {
      return res.status(500).json({ error: "Didit KYC is not configured on the server." })
    }

    const payload = {
      workflow_id: didit.workflowId,
      vendor_data: String(req.user.id),
      metadata: {
        email: user.email,
        walletAddress: user.walletAddress || null,
      },
    }

    if (didit.callbackUrl) payload.callback = didit.callbackUrl

    const response = await fetch(`${didit.apiBase}/session/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": didit.apiKey,
      },
      body: JSON.stringify(payload),
    })

    const result = await response.json().catch(() => null)
    if (!response.ok) {
      return res
        .status(response.status || 500)
        .json({ error: result?.detail || result?.message || "Didit session creation failed." })
    }

    user.diditSessionId = result.session_id || user.diditSessionId
    user.diditSessionStatus = result.status || user.diditSessionStatus || "Not Started"
    await user.save()

    res.status(201).json({ message: "KYC session created.", session: result })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
}

async function handleWebhook(req, res) {
  try {
    const signature = req.get("X-Signature-V2") || req.get("x-signature-v2")
    const timestamp = req.get("X-Timestamp") || req.get("x-timestamp")

    const event = req.body
    if (!event || typeof event !== "object") {
      return res.status(400).json({ error: "Invalid webhook payload." })
    }

    if (!verifySignatureV2(event, signature, timestamp)) {
      return res.status(401).json({ error: "Invalid Didit webhook signature." })
    }

    const { webhook_type, status, vendor_data, session_id } = event

    let user = null
    if (vendor_data && mongoose.Types.ObjectId.isValid(vendor_data)) {
      user = await User.findById(vendor_data)
    }

    if (!user && session_id) {
      user = await User.findOne({ diditSessionId: session_id })
    }

    if (user) {
      if (session_id) user.diditSessionId = session_id
      user.diditSessionStatus = status || user.diditSessionStatus

      if (status === "Approved") {
        user.isVerified = true
      } else if (["Declined", "Expired", "Kyc Expired", "Abandoned"].includes(status)) {
        user.isVerified = false
      }

      await user.save()
    }

    res.json({ ok: true })
  } catch (error) {
    console.error("Didit webhook failed", error)
    res.status(500).json({ error: error.message })
  }
}

module.exports = {
  createKycSession,
  handleWebhook,
}
