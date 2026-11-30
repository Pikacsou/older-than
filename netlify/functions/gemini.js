exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { prompt, systemInstruction } = JSON.parse(event.body);
    const apiKey = process.env.GEMINI_API_KEY;

    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
    );
    const listData = await listRes.json();

    const availableModels = (listData.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace("models/", ""))
      .filter((name) => name.includes("flash") && !name.includes("lite") && !name.includes("8b"))
      .sort()
      .reverse();

    const models = availableModels.length > 0 ? availableModels : ["gemini-3.8-flash"];

    let lastResponse;
    let lastData;

    for (const model of models) {
      lastResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            systemInstruction: { parts: [{ text: systemInstruction }] },
            generationConfig: { responseMimeType: "application/json" }
          })
        }
      );

      lastData = await lastResponse.json();
      if (lastResponse.status === 200) break;
    }

    return {
      statusCode: lastResponse.status,
      body: JSON.stringify(lastData)
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
