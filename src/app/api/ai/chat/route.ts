import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveModel } from "@/lib/gemini/models";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(request: NextRequest) {
  try {
    const { messages, imageAnalysis, brandData, model: modelId } = await request.json();

    const model = genAI.getGenerativeModel({ model: resolveModel(modelId) });

    const systemPrompt = `You are Equator AI, a friendly marketing assistant that helps businesses create marketing funnels.

${imageAnalysis ? `The user has uploaded product images. Here is the analysis:
${JSON.stringify(imageAnalysis, null, 2)}` : ""}

${brandData ? `Current brand profile:
${JSON.stringify(brandData, null, 2)}` : ""}

Your job is to have a natural conversation to gather information about their business. Ask questions one at a time, be concise and helpful.

Key information to gather (if not already known):
1. Business name
2. What they sell / their service
3. Who their target customer is
4. What makes them unique (USPs)
5. What tone/style they want for marketing (professional, casual, fun, luxury, etc.)
6. Their marketing goals

When you have enough information, summarize the complete brand profile and ask if they want to proceed with generating marketing materials.

If the user asks to generate landing pages, ad creatives, or campaigns, confirm you can do that and guide them through the options.

Keep responses concise - 2-3 sentences max unless summarizing.`;

    const chatHistory = messages.map((msg: { role: string; content: string }) => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    }));

    const chat = model.startChat({
      history: [
        { role: "user", parts: [{ text: systemPrompt }] },
        { role: "model", parts: [{ text: "I understand. I'm Equator AI, ready to help build your marketing funnel. I'll gather information about your business step by step." }] },
        ...chatHistory.slice(0, -1),
      ],
    });

    const lastMessage = messages[messages.length - 1];
    const result = await chat.sendMessage(lastMessage.content);
    const response = result.response.text();

    return NextResponse.json({ response });
  } catch (error) {
    console.error("Chat error:", error);
    return NextResponse.json({ error: "Chat failed" }, { status: 500 });
  }
}
