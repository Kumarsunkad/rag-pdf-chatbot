import type { VectorStoreRetriever } from '@langchain/core/vectorstores';
import type { Embeddings } from '@langchain/core/embeddings';
import { RunnableConfig } from '@langchain/core/runnables';
import { OpenAIEmbeddings } from '@langchain/openai';
import { SupabaseVectorStore } from '@langchain/community/vectorstores/supabase';
import { createClient } from '@supabase/supabase-js';
import {
  BaseConfigurationAnnotation,
  ensureBaseConfiguration,
} from './configuration.js';

import { MemoryVectorStore } from 'langchain/vectorstores/memory';
import { OllamaEmbeddings } from '@langchain/ollama';

// ---------- SHARED SINGLETON MEMORY STORE ----------
let _memEmbeddings: Embeddings | null = null;
let _memStore: MemoryVectorStore | null = null;

export async function getMemoryVectorStore(): Promise<MemoryVectorStore> {
  if (!_memEmbeddings) {
    _memEmbeddings = new OllamaEmbeddings({ model: 'nomic-embed-text' });
  }
  if (!_memStore) {
    _memStore = new MemoryVectorStore(_memEmbeddings);
  }
  return _memStore;
}
// ---------------------------------------------------

export async function makeSupabaseRetriever(
  configuration: typeof BaseConfigurationAnnotation.State,
): Promise<VectorStoreRetriever> {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables are not defined',
    );
  }
  const embeddings = new OpenAIEmbeddings({
    model: 'text-embedding-3-small',
  });
  const supabaseClient = createClient(
    process.env.SUPABASE_URL ?? '',
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  );
  const vectorStore = new SupabaseVectorStore(embeddings, {
    client: supabaseClient,
    tableName: 'documents',
    queryName: 'match_documents',
  });
  return vectorStore.asRetriever({
    k: configuration.k,
    // Supabase retriever accepts object filters
    filter: configuration.filterKwargs as any,
  });
}

// ✅ Memory retriever uses the shared singleton store
export async function makeMemoryRetriever(
  configuration: typeof BaseConfigurationAnnotation.State,
): Promise<VectorStoreRetriever> {
  const vectorStore = await getMemoryVectorStore();
  return vectorStore.asRetriever({
    k: configuration.k,
    // MemoryVectorStore expects a function or undefined (not an object)
    filter: undefined,
  });
}

export async function makeRetriever(
  config: RunnableConfig,
): Promise<VectorStoreRetriever> {
  const configuration = ensureBaseConfiguration(config);

  if (configuration.retrieverProvider === 'supabase') {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return makeMemoryRetriever(configuration);
    }
    return makeSupabaseRetriever(configuration);
  }

  // default/fallback
  return makeMemoryRetriever(configuration);
}
