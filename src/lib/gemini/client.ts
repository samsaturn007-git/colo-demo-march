import { GoogleGenerativeAI } from "@google/generative-ai";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export const geminiFlash = genAI.getGenerativeModel({
  model: DEFAULT_GEMINI_MODEL,
});

export const geminiPro = genAI.getGenerativeModel({
  model: DEFAULT_GEMINI_MODEL,
});

export { genAI };
