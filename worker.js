export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return new Response("Use POST", { status: 405, headers: cors });
    try {
      const body = await request.json();
      const count = body.kind === "pre" ? 5 : 10;
      const topicLine = body.kind === "pre"
        ? "Выбери подходящую тему из школьной программы 8 класса по этому предмету."
        : `Тема урока: ${String(body.topic || "").slice(0,180)}`;
      const prompt = `Создай учебный тест на русском языке для 8 класса. Предмет: ${String(body.subject || "").slice(0,80)}. ${topicLine}
Верни ТОЛЬКО корректный JSON вида:
{"questions":[{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"Краткое объяснение"}]}
Нужно ровно ${count} вопросов. Один правильный ответ на вопрос. answer — индекс правильного варианта от 0 до 3. Не добавляй Markdown и текст вне JSON. Не повторяй вопросы.`;
      // Configure AI_PROVIDER_URL and AI_MODEL as Worker variables and API key as a secret.
      const response = await fetch(env.AI_PROVIDER_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${env.AI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.5
        })
      });
      if (!response.ok) throw new Error("AI provider error: " + response.status);
      const result = await response.json();
      const raw = result.choices?.[0]?.message?.content;
      if (!raw) throw new Error("Empty AI response");
      const parsed = JSON.parse(raw.replace(/^```json\s*|```$/g, "").trim());
      if (!Array.isArray(parsed.questions) || parsed.questions.length !== count) throw new Error("Unexpected question count");
      return Response.json(parsed, { headers: cors });
    } catch (e) {
      return Response.json({ error: String(e.message || e) }, { status: 500, headers: cors });
    }
  }
};