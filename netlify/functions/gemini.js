exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const { prompt, systemInstruction } = JSON.parse(event.body);
    const apiKey = process.env.OPENROUTER_API_KEY;

    // 1. Récupère automatiquement la liste actuelle des modèles gratuits sur OpenRouter
    let freeModels = ["openrouter/free"];
    try {
      const listRes = await fetch("https://openrouter.ai/api/v1/models");
      const listData = await listRes.json();
      const dynamicFree = (listData.data || [])
        .filter((m) => m.id.endsWith(":free") && (m.id.includes("llama") || m.id.includes("mistral") || m.id.includes("gemma") || m.id.includes("qwen")))
        .map((m) => m.id);
      if (dynamicFree.length > 0) {
        freeModels = [...dynamicFree, "openrouter/free"];
      }
    } catch (_) {}

    let lastResponse = { status: 503 };
    let lastData = { error: { message: "Aucun modèle gratuit disponible." } };

    // 2. Essaie les modèles gratuits actifs jusqu'à obtenir un succès (200)
    for (const model of freeModels.slice(0, 4)) {
      lastResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: prompt }
          ],
          temperature: 0.2
        })
      });

      lastData = await lastResponse.json();
      if (lastResponse.status === 200 && lastData.choices?.[0]?.message?.content) {
        break;
      }
    }

    if (lastResponse.status !== 200) {
      return { statusCode: lastResponse.status, body: JSON.stringify(lastData) };
    }

    // Nettoie d'éventuelles balises ```json ... ``` renvoyées par un modèle gratuit
    let text = lastData.choices[0].message.content.trim();
    text = text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();

    return {
      statusCode: 200,
      body: JSON.stringify({
        candidates: [{ content: { parts: [{ text }] } }]
      })
    };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
