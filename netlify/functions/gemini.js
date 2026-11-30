exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { prompt, systemInstruction } = JSON.parse(event.body);
    const apiKey = process.env.GEMINI_API_KEY;
    const models = ["gemini-3.8-flash", "gemini-3.5-flash"];

    let lastResponse;
    let lastData;

    for (const model of models) {
      try {
        lastResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              systemInstruction: { parts: [{ text: systemInstruction }] },
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.2
              }
            })
          }
        );

        lastData = await lastResponse.json();
        if (lastResponse.status === 200) break;
      } catch (fetchErr) {
        lastResponse = { status: 503 };
        lastData = { error: { message: "Délai dépassé, nouvelle tentative..." } };
      }
    }

    return {
      statusCode: lastResponse.status,
      body: JSON.stringify(lastData)
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
