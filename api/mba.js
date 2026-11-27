
/*
 * AI MBA Buddy - GJIMT
 * API Gateway for AiSensy and Google Apps Script
 * Version 3.1
 */

module.exports = async function handler(req, res) {

  res.setHeader("Cache-Control", "no-store");

  if (!["GET", "POST"].includes(req.method)) {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  const SCRIPT_URL = process.env.GOOGLE_SCRIPT_URL;
  const API_SECRET = process.env.MBA_API_SECRET;
  const GATEWAY_SECRET = process.env.MBA_GATEWAY_SECRET;

  if (!SCRIPT_URL || !API_SECRET || !GATEWAY_SECRET) {
    return res.status(500).json({
      success: false,
      message: "API configuration incomplete"
    });
  }

  try {

    const options = {
      method: req.method,
      redirect: "follow",
      headers: {
        "Accept": "application/json"
      }
    };

    if (req.method === "POST") {

      let body = req.body || {};

      if (typeof body === "string") {
        try {
          body = JSON.parse(body);
        } catch {
          return res.status(400).json({
            success: false,
            message: "Invalid JSON request"
          });
        }
      }

      if (!body || typeof body !== "object" ||
          Array.isArray(body)) {
        return res.status(400).json({
          success: false,
          message: "Invalid request body"
        });
      }

      if (body.action !== "test" &&
          body.action !== "assess") {
        return res.status(400).json({
          success: false,
          message: "Invalid action"
        });
      }

      if (body.action === "assess" &&
          req.headers["x-mba-key"] !== GATEWAY_SECRET) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized request"
        });
      }

      if (body.action === "assess") {

        const required = [
          "mobile",
          "exam",
          "class10",
          "class12",
          "graduation",
          "workExperience"
        ];

        const missing = required.filter(
          key => !String(body[key] ?? "").trim()
        );

        if (missing.length) {
          return res.status(400).json({
            success: false,
            message: "Missing student information",
            missing: missing
          });
        }

        if (body.consent !== "Granted") {
          return res.status(400).json({
            success: false,
            message: "Student consent is required"
          });
        }

      }

      options.headers["Content-Type"] =
        "application/json";

      options.body = JSON.stringify({
        ...body,
        apiKey: API_SECRET
      });

    }

    const response = await fetch(
      SCRIPT_URL,
      options
    );

    const responseText = await response.text();

    let data;

    try {
      data = JSON.parse(responseText);
    } catch {
      return res.status(502).json({
        success: false,
        message: "Invalid Google Apps Script response"
      });
    }

    if (!response.ok) {
      return res.status(502).json({
        success: false,
        message: "Google Apps Script request failed"
      });
    }

    if (data.success !== true) {
      return res.status(
        data.message === "Unauthorized request"
          ? 401 : 422
      ).json({
        success: false,
        message: data.message || "Assessment failed"
      });
    }

    // AiSensy response compatibility
    // Preserve original response fields
    // Also provide nested data fields


const originalUrl = String(
  data.pdf_url || data.pdfurl || ""
).trim();

const reportlink = originalUrl.split("?")[0];

return res.status(200).json({
  ...data,
  pdfurl: reportlink,
  reportlink: reportlink,
  data: {
    ...data,
    pdfurl: reportlink,
    reportlink: reportlink
  }
});


  } catch (error) {

    console.error("MBA Gateway error:", error.name);

    return res.status(502).json({
      success: false,
      message: "Unable to process assessment request"
    });

  }

};

