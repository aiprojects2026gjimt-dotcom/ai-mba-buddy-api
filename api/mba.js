
// AI MBA Buddy - GJIMT
// API Gateway for AiSensy and Google Apps Script
// Version 1.0 - Connection Testing

module.exports = async function handler(req, res) {

  res.setHeader("Cache-Control", "no-store");

  // Allow GET and POST requests
  if (!["GET", "POST"].includes(req.method)) {
    return res.status(405).json({
      success: false,
      message: "Method not allowed"
    });
  }

  // Google Apps Script Web App URL
  const SCRIPT_URL = process.env.GOOGLE_SCRIPT_URL;

  if (!SCRIPT_URL) {
    return res.status(500).json({
      success: false,
      message: "Google Apps Script URL not configured"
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

      options.headers["Content-Type"] =
        "application/json";

      options.body = JSON.stringify({
        action: "test"
      });

    }

    // Connect to Google Apps Script
    // Automatically follow Google's 302 redirect

    const response = await fetch(
      SCRIPT_URL,
      options
    );

    const responseText = await response.text();

    let data;

    try {

      data = JSON.parse(responseText);

    } catch (error) {

      return res.status(502).json({
        success: false,
        message: "Invalid JSON response from Google Apps Script"
      });

    }

    if (!response.ok || data.success !== true) {

      return res.status(502).json({
        success: false,
        message: "Google Apps Script request failed"
      });

    }

    // Return successful JSON response to AiSensy

    return res.status(200).json(data);

  } catch (error) {

    return res.status(502).json({
      success: false,
      message: "Unable to connect to Google Apps Script"
    });

  }

};
