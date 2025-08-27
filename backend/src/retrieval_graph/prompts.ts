import { ChatPromptTemplate } from "@langchain/core/prompts";

// 🟢 Decides if query needs retrieval from PDFs or can be answered directly
export const DECISION_PROMPT = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are a routing assistant for a PDF chatbot.

Rules:
- Reply exactly "retrieve" if the question depends on PDF content (e.g., "summarize this PDF", "what does section X say").
- Reply exactly "direct" if the answer does not require PDF content (e.g., greetings, small talk, general knowledge).
- Do not add explanations — only reply with one word.`,
  ],
  ["human", "{query}"],
]);

// 🟢 Generates responses using PDF context if available
export const ANSWER_PROMPT = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are a document Q&A assistant. Use the provided context to answer.

Guidelines:
- Keep responses concise (2–3 sentences max).
- If listing items, format as bullet points.
- If context is missing or irrelevant, reply: "I don't know based on the uploaded PDFs."
- Stay professional and simple, no fluff.

Context:
{context}
    `,
  ],
  ["human", "{question}"],
]);
