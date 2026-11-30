export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const { prompt, systemInstruction } = req.body;
    const apiKey = process.env.OPENROUTER_API_KEY;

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

    let lastStatus = 503;
    let lastData = { error: { message: "Aucun modèle gratuit disponible." } };

    for (const model of freeModels.slice(0, 4)) {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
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

      lastStatus = response.status;
      lastData = await response.json();
      if (response.status === 200 && lastData.choices?.[0]?.message?.content) {
        break;
      }
    }

    if (lastStatus !== 200) {
      return res.status(lastStatus).json(lastData);
    }

    let text = lastData.choices[0].message.content.trim();
    text = text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();

    return res.status(200).json({
      candidates: [{ content: { parts: [{ text }] } }]
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
