require("dotenv").config();
const axios = require("axios");
const OpenAI = require("openai");

const openaiKey = process.env.OPENAI_API_KEY;
const openaiClient = openaiKey ? new OpenAI({ apiKey: openaiKey }) : null;

function normalizeText(text) {
  return text
    .replace(/```(?:json)?/g, "")
    .replace(/\r/g, "")
    .trim();
}

function extractJsonObject(text) {
  const match = text.match(/\{[\s\S]*\}/);
  return match ? match[0] : text;
}

async function callGroq(prompt) {
  const response = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "llama-3.3-70b-versatile",
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant that generates Chrome extension source code."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 2000,
      temperature: 0.6
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json"
      }
    }
  );

  return response.data?.choices?.[0]?.message?.content || response.data?.choices?.[0]?.text || "";
}

async function callOpenAI(prompt) {
  if (!openaiClient) {
    throw new Error("OpenAI API key is not configured.");
  }

  const response = await openaiClient.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content: "You are a helpful assistant that generates Chrome extension source code."
      },
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.6,
    max_tokens: 2000
  });

  return response.choices?.[0]?.message?.content || "";
}

function buildPrompt(prompt) {
  return `Create a Chrome extension based on the user's request.\n\nReturn exactly one JSON object with the following keys:\n- \"manifest.json\"\n- \"content.js\"\n- \"popup.html\"\n\nOptional keys:\n- \"style.css\"\n- \"background.js\"\n\nEach value must be a valid string containing the full file contents.\nDo NOT wrap the JSON in markdown or code fences.\nDo NOT include any icons or image files.\nThe generated manifest must use Manifest V3 and include an \"action\" with \"default_popup\": \"popup.html\".\nUse \n for all newlines inside strings.\n\nUser request: ${prompt}`;
}

async function generateExtension(prompt) {
  const fullPrompt = buildPrompt(prompt);
  let rawText = "";
  let lastError = null;

  if (process.env.GROQ_API_KEY) {
    try {
      rawText = await callGroq(fullPrompt);
    } catch (err) {
      lastError = err;
      const code = err.response?.data?.error?.code || err.response?.status;
      console.log("GROQ ERROR:", err.response?.data || err.message || err);
      if (code !== "invalid_api_key" && code !== 401 && code !== 403) {
        throw err;
      }
      console.log("Falling back to OpenAI because GROQ key is invalid or unauthorized.");
    }
  }

  if (!rawText && openaiClient) {
    try {
      rawText = await callOpenAI(fullPrompt);
    } catch (err) {
      lastError = err;
      console.log("OPENAI ERROR:", err.response?.data || err.message || err);
    }
  }

  if (!rawText) {
    console.log("No AI response available.", lastError);
    return {
      "manifest.json": "// AI failed",
      "content.js": "// AI failed",
      "popup.html": "<h1>API Error</h1>"
    };
  }

  const cleaned = normalizeText(rawText);
  const jsonText = extractJsonObject(cleaned);

  try {
    return JSON.parse(jsonText);
  } catch (parseError) {
    console.log("RAW AI OUTPUT:", rawText);
    console.log("EXTRACTED JSON:", jsonText);
    console.log("PARSE ERROR:", parseError.message);

    const safeText = jsonText
      .replace(/,\s*([\]}])/g, "$1")
      .replace(/\t/g, "  ");

    try {
      return JSON.parse(safeText);
    } catch (secondError) {
      console.log("SECOND PARSE ERROR:", secondError.message);
    }

    return {
      "manifest.json": "// AI failed to return valid JSON. Check the server logs for the raw output.",
      "content.js": "// AI failed",
      "popup.html": "<h1>AI failed to generate valid files.</h1>"
    };
  }
}

module.exports = generateExtension;
