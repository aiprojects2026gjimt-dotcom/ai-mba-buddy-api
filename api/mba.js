
/*
 * AI MBA Buddy
 * API Gateway for AiSensy and Google Apps Script
 * Version 4.0
 */

module.exports = async function handler(req, res) {

  res.setHeader("Cache-Control", "no-store");

  const fail = (status, message, extra = {}) =>
    res.status(status).json({
      success: false,
      message,
      ...extra
    });

  if (!["GET", "POST"].includes(req.method)) {
    return fail(405, "Method not allowed");
  }

  const {
    GOOGLE_SCRIPT_URL,
    MBA_API_SECRET,
    MBA_GATEWAY_SECRET
  } = process.env;

  if (
    !GOOGLE_SCRIPT_URL ||
    !MBA_API_SECRET ||
    !MBA_GATEWAY_SECRET
  ) {
    return fail(500, "API configuration incomplete");
  }

  try {

    const options = {
      method: req.method,
      redirect: "follow",
      headers: {
        Accept: "application/json"
      }
    };

    let action;

    if (req.method === "POST") {

      let body = req.body;

      if (typeof body === "string") {
        try {
          body = JSON.parse(body);
        } catch {
          return fail(400, "Invalid JSON request");
        }
      }

      if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
      ) {
        return fail(400, "Invalid request body");
      }

      action = body.action;

      if (!["test", "assess"].includes(action)) {
        return fail(400, "Invalid action");
      }

      if (action === "assess") {

        // Verify AiSensy API authentication

        if (
          req.headers["x-mba-key"] !==
          MBA_GATEWAY_SECRET
        ) {
          return fail(401, "Unauthorized request");
        }

        const clean = value =>
          String(value ?? "").trim();

        const exam = clean(body.exam).toUpperCase();

        // Required student information

        const required = [
          "name",
          "mobile",
          "exam",
          "class10",
          "class12",
          "graduation"
        ];

        // Entrance score is not required
        // when no entrance exam is selected

        if (exam !== "NO ENTRANCE EXAM") {
          required.push("score");
        }

        const missing = required.filter(
          key =>
            !clean(body[key]) ||
            clean(body[key]).startsWith("$")
        );

        if (missing.length) {
          return fail(
            400,
            "Missing student information",
            { missing }
          );
        }

        // Validate mobile number

        if (
          !/^\+?\d{10,15}$/.test(clean(body.mobile))
        ) {
          return fail(
            400,
            "Valid mobile number required"
          );
        }

        // Verify student consent

        if (body.consent !== "Granted") {
          return fail(
            400,
            "Student consent is required"
          );
        }

        // Validate selected PDF category

        const reportType = clean(
          body.reportType || "all"
        ).toLowerCase();

        const allowedReportTypes = [
          "ambitious",
          "realistic",
          "backup",
          "all"
        ];

        if (
          !allowedReportTypes.includes(reportType)
        ) {
          return fail(400, "Invalid report type");
        }

        body = {
          ...body,
          reportType
        };

        // Clean student input values

        for (const key of [...required, "score"]) {

          if (body[key] != null) {
            body[key] = clean(body[key]);
          }

        }

        if (exam === "NO ENTRANCE EXAM") {
          body.score = "Not applicable";
        }

      }

      // Forward request to Google Apps Script

      options.headers["Content-Type"] =
        "application/json";

      options.body = JSON.stringify({
        ...body,
        apiKey: MBA_API_SECRET
      });

    }
if (action === "assess") {

  const testResult = {
    success: true,
    reportType: "ambitious",
    ambitious: "API test successful",
    realistic: "API test successful",
    backup: "API test successful",
    review: "API test successful",
    pdfurl: "https://drive.google.com/",
    pdf_url: "https://drive.google.com/",
    reportlink: "https://drive.google.com/"
  };

  return res.status(200).json({
    ...testResult,
    data: {
      ...testResult
    }
  });

}
    // Connect with Google Apps Script

    const response = await fetch(
      GOOGLE_SCRIPT_URL,
      options
    );

    if (!response.ok) {
      return fail(
        502,
        "Google Apps Script request failed"
      );
    }

    let data;

    try {

      data = await response.json();

    } catch {

      return fail(
        502,
        "Invalid Google Apps Script response"
      );

    }

    if (!data || data.success !== true) {

      return fail(
        data?.message === "Unauthorized request"
          ? 401
          : 422,
        data?.message || "Assessment failed"
      );

    }

    // Handle connection test

    if (action !== "assess") {

      return res.status(200).json({
        ...data,
        data: {
          ...data
        }
      });

    }

    // Extract generated PDF report link

    const reportlink = String(
      data.reportlink ||
      data.pdfurl ||
      data.pdf_url ||
      ""
    ).trim();

    let url;

    try {

      url = new URL(reportlink);

    } catch {

      return fail(
        502,
        "Report URL missing or invalid"
      );

    }

    // Validate Google Drive report URL

    if (
      url.protocol !== "https:" ||
      url.hostname !== "drive.google.com"
    ) {
      return fail(
        502,
        "Unexpected report URL"
      );
    }

    // AiSensy response compatibility
    // Preserve Google Drive resource keys

    const result = {
      ...data,
      pdfurl: reportlink,
      pdf_url: reportlink,
      reportlink: reportlink
    };

    return res.status(200).json({

      ...result,

      data: {
        ...result
      }

    });

  } catch (error) {

    console.error(
      "MBA Gateway error:",
      error.name
    );

    return fail(
      502,
      "Unable to process assessment request"
    );

  }

};
