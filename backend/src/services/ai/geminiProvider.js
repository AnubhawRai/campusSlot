const env = require('../../config/env');

const SYSTEM_INSTRUCTION = `You are a structured requirement extractor for CampusSlot Pro (a university room booking system).
Extract ONLY room booking search parameters from the user's natural language request as strict JSON.
Never invent room names, availability, or booking confirmations.
Valid resourceType values: "CLASSROOM", "COMPUTER_LAB", "SEMINAR_HALL", "MEETING_ROOM", or null.
Canonical equipment tags: "projector", "workstations", "whiteboard", "smartboard", "microphone", "audio_system", "video_conferencing", "ac", "tv_display", "ethernet".
Return JSON with exactly these keys:
{
  "date": "YYYY-MM-DD" | null,
  "startTime": "HH:MM" (24-hour) | null,
  "endTime": "HH:MM" (24-hour) | null,
  "minCapacity": integer | null,
  "resourceType": string | null,
  "equipment": string[],
  "building": string | null,
  "ambiguities": string[]
}`;

async function extractWithGemini(prompt, referenceDate = new Date()) {
  if (!env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.GEMINI_MODEL
  )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  const todayIso = referenceDate.toISOString().slice(0, 10);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Reference date (today): ${todayIso}\nUser request: ${prompt}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned status ${response.status}`);
  }

  const payload = await response.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini response did not contain JSON text');
  }

  return JSON.parse(rawText);
}

module.exports = { extractWithGemini };
