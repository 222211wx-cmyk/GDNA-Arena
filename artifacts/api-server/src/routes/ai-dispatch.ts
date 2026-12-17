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

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

// Mounted under /api → POST /api/ai/dispatch
router.post("/ai/dispatch", async (req, res) => {
  try {
    const { botId = "gdna-ai", message, userContext = "" } = req.body ?? {};
    const apiKey = process.env.GEMINI_API_KEY;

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

    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: persona }] },
        contents: [
          {
            role: "user",
            parts: [{ text: `${ctx ? `معلومات المستخدم: ${ctx}\n` : ""}${message}` }],
          },
        ],
      }),
    });

    if (!response.ok) {
      console.error("[AI Hub] Gemini error", response.status, await response.text());
      return res.status(502).json({ error: "فشل الاتصال بخدمة الذكاء الاصطناعي" });
    }

    const data: any = await response.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text || "عذراً، لم أتمكن من معالجة الطلب حالياً.";

    return res.status(200).json({ success: true, botId, reply });
  } catch (error) {
    console.error("[AI Hub Error]:", error);
    return res.status(500).json({ error: "حدث خطأ أثناء الاتصال بالذكاء الاصطناعي" });
  }
});

export default router;
