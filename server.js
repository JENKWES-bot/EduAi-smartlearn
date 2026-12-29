
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 10000;

app.use(express.json({ limit: "10mb" }));
app.use(express.static(__dirname));

app.get("/api/health", (req, res) => {
  res.json({
    status: "success",
    app: "EduAI SmartLearn",
    message: "EduAI server is running!"
  });
});

// Secure Gemini AI connection
app.post("/api/ask", async (req, res) => {
  try {
    const { prompt, imageBase64, mimeType } = req.body;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({
        error: "Please enter a question."
      });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(503).json({
        error: "EduAI AI service is not configured yet."
      });
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const parts = [{ text: prompt }];

    if (imageBase64) {
      if (typeof imageBase64 !== "string" ||
          imageBase64.length > 8 * 1024 * 1024) {
        return res.status(400).json({
          error: "Image is too large or invalid."
        });
      }

      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
      ];

      if (!allowedTypes.includes(mimeType)) {
        return res.status(400).json({
          error: "Unsupported image format."
        });
      }

      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: imageBase64
        }
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{
              text: "You are EduAI SmartLearn, a helpful educational teacher. Explain school subjects clearly, use step-by-step solutions, support Nigerian students preparing for WAEC, NECO and JAMB, and encourage students to understand their lessons."
            }]
          },
          contents: [{
            role: "user",
            parts
          }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini error:", data.error?.message);

      return res.status(502).json({
        error: "EduAI could not get an AI response. Please try again."
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("\n");

    if (!answer) {
      return res.status(502).json({
        error: "No answer was returned. Please try again."
      });
    }

    res.json({
      success: true,
      answer
    });

  } catch (error) {
    console.error("EduAI server error:", error.message);

    res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`EduAI running on port ${PORT}`);
});
