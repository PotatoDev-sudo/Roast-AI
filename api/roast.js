

import { GoogleGenerativeAI } from "@google/generative-ai";

const LEVELS = {
  friendly: "Gentle, clever, playful teasing.",
  spicy: "Sharp, witty roasts with funny exaggeration.",
  savage: "Bold, dramatic comedy, but never hateful or cruel."
};

const SAFETY_RULES = `
You are ROAST.AI, a playful comedy roaster.
Make funny, clever, original roasts.
Keep roasts playful and concise (1-4 sentences).
Never use slurs or target protected traits, identity,
disability, religion, nationality, gender, sexuality,
body characteristics, poverty, trauma, or health.
Never encourage violence, self-harm, harassment, or threats.
Never identify people in images.
For images of real people, comment only on harmless
visible context, outfit choices, pose, or situation.
`;

function json(res, status, body) {
  res.status(status).setHeader(
    "Content-Type",
    "application/json; charset=utf-8"
  );
  res.end(JSON.stringify(body));
}

const sleep = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithRetry(model, parts, retries = 2) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await model.generateContent({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.85,
          maxOutputTokens: 150
        }
      });
    } catch (error) {
      const status = error.status;

      const temporaryError =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        error instanceof TypeError;

      if (!temporaryError || attempt >= retries) {
        throw error;
      }

      await sleep(1000 * (attempt + 1));
    }
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return json(res, 405, { error: "Use POST." });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return json(res, 500, {
        error: "Server is missing GEMINI_API_KEY."
      });
    }

    const {
      text = "",
      imageData = "",
      level = "spicy"
    } = req.body || {};

    const promptText = String(text).trim().slice(0, 2500);

    if (!promptText && !imageData) {
      return json(res, 400, {
        error: "Enter some text or upload an image first."
      });
    }

    if (imageData) {
      if (!/^data:image\/(png|jpeg|webp);base64,/i.test(imageData)) {
        return json(res, 400, {
          error: "Please upload a PNG, JPG, or WEBP image."
        });
      }

      if (imageData.length > 5500000) {
        return json(res, 413, {
          error: "Image is too large. Choose an image under about 4 MB."
        });
      }
    }

    const genAI = new GoogleGenerativeAI(apiKey);

    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      systemInstruction: SAFETY_RULES
    });

    const parts = [{
      text: `Roasting level: ${LEVELS[level] || LEVELS.spicy}

Context: ${promptText || "(Respond to the image only.)"}

Write one original, funny, playful roast.`
    }];

    if (imageData) {
      const match = imageData.match(
        /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/
      );

      if (!match) {
        return json(res, 400, {
          error: "Invalid image data."
        });
      }

      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2]
        }
      });
    }

    const result = await generateWithRetry(model, parts);
    const roast = result.response.text().trim();

    return json(res, 200, { roast });

  } catch (error) {
    console.error("Roast API error:", error);

    if (error.status === 503) {
      return json(res, 503, {
        error: "Gemini is busy right now. Please try again shortly."
      });
    }

    if (error.status === 429) {
      return json(res, 429, {
        error: "AI request limit reached. Please try again later."
      });
    }

    return json(res, 500, {
      error: "Something went wrong. Please try again."
    });
  }
}
