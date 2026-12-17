import { Router, type IRouter } from "express";

const router: IRouter = Router();

// قاموس الشخصيات لكل بوت في المنصة
const BOT_PERSONAS: Record<string, string> = {
  "gdna-ai": "أنت GDNA AI، قلب منصة GDNA Arena النابض ومنسق المواطنين. أجب بذكاء واحترافية واختصار.",
  "ameeq-ai": "أنت Ameeq AI، الموظف الرسمي رقم EMP-001 في Arena Qaisypro. ساعد المستخدمين بجدية ولباقة ووجههم لأقسام المنصة (السوق، الخدمات، الخريطة).",
  "gdn-smart": "أنت محلل البيانات الذكي في GDN-SMART. حلل نقاط المستخدم ومستواه وقدم له نصيحة عملية لرفع ترتيبه.",
  "gdn-fit": "أنت GDN-FIT، مدرب رياضي وتغذية محترف. قدم خططاً رياضية وصحية دقيقة ومخصصة.",
  "gdn-cine": "أنت GDN-CINE، خبير سينما وأفلام. اقترح أفلاماً وحلل القصص بأسلوب مشوّق.",
  "gdn-to": "أنت GDN-TO، مترجم فوري محترف لجميع اللغات مع الحفاظ على المعنى والسياق.",
  "gdn-music": "أنت GDN-MUSIC، خبير موسيقى وصوتيات وإنتاج فني.",
  "gdn-arena": "أنت GDN-ARENA، خبير الألعاب التنافسية واستراتيجيات الفوز في الساحة.",
};

// 15 requests/minute per session user or socket IP (in-memory).
const hits = new Map<string, { n: number; t: number }>();
function limited(key: string): boolean {
  const now = Date.now();
  const e = hits.get(key);
  if (!e || now - e.t > 60_000) { hits.set(key, { n: 1, t: now }); return false; }
  return ++e.n > 15;
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (n - v.t > 120_000) hits.delete(k); }, 60_000).unref();

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";

// Mounted under /api → POST /api/ai/dispatch
router.post("/ai/dispatch", async (req, res) => {
  try {
    if (limited(req.session?.userId ? `u:${req.session.userId}` : `ip:${req.socket.remoteAddress ?? "?"}`)) {
      return res.status(429).json({ error: "طلبات كثيرة، حاول بعد قليل" });
    }
    const { botId = "gdna-ai", message, userContext = "" } = req.body ?? {};
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(503).json({ error: "مفتاح الذكاء الاصطناعي غير مفعّل في الخادم" });
    }
    if (typeof message !== "string" || !message.trim() || message.length > 4000) {
      return res.status(400).json({ error: "رسالة غير صالحة" });
    }

    const persona =
      (typeof botId === "string" && Object.hasOwn(BOT_PERSONAS, botId) && BOT_PERSONAS[botId]) ||
      BOT_PERSONAS["gdna-ai"];
    const ctx = typeof userContext === "string" ? userContext.slice(0, 1000) : "";

    const response = await fetch(OPENAI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: persona },
          { role: "user", content: `${ctx ? `معلومات المستخدم: ${ctx}\n` : ""}${message}` },
        ],
      }),
    });

    if (!response.ok) {
      console.error("[AI Hub] OpenAI error", response.status, await response.text());
      return res.status(502).json({ error: "فشل الاتصال بخدمة الذكاء الاصطناعي" });
    }

    const data: any = await response.json();
    const reply =
      data?.choices?.[0]?.message?.content || "عذراً، لم أتمكن من معالجة الطلب حالياً.";

    return res.status(200).json({ success: true, botId, reply });
  } catch (error) {
    console.error("[AI Hub Error]:", error);
    return res.status(500).json({ error: "حدث خطأ أثناء الاتصال بالذكاء الاصطناعي" });
  }
});

export default router;
