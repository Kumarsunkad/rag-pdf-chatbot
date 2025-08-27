import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { ChatOllama } from "@langchain/ollama";

/**
 * Always load Ollama as the chat model (local).
 * Ignores provider name and forces llama3.2:3b.
 */
export async function loadChatModel(
  _fullySpecifiedName: string,
  temperature: number = 0.2,
): Promise<BaseChatModel> {
  return new ChatOllama({
    model: "llama3.2:3b",   // Local Ollama chat model
    temperature: temperature,
  });
}
