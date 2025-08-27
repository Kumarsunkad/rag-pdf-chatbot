import { StateGraph, START, END } from '@langchain/langgraph';
import { AgentStateAnnotation } from './state.js';
import { makeRetriever } from '../shared/retrieval.js';
import { formatDocs } from './utils.js';
import { HumanMessage } from '@langchain/core/messages';
import { RunnableConfig } from '@langchain/core/runnables';

import {
  AgentConfigurationAnnotation,
  ensureAgentConfiguration,
} from './configuration.js';
import { loadChatModel } from '../shared/utils.js';

// 👇 use your new, unique prompts
import { DECISION_PROMPT, ANSWER_PROMPT } from './prompts.js';

/**
 * Decide whether to retrieve documents or answer directly.
 * We expect the model to return EXACTLY "retrieve" or "direct".
 * We keep parsing defensive to handle different LLM provider quirks.
 */
async function checkQueryType(
  state: typeof AgentStateAnnotation.State,
  config: RunnableConfig,
): Promise<{ route: 'retrieve' | 'direct' }> {
  const configuration = ensureAgentConfiguration(config);
  const model = await loadChatModel(configuration.queryModel);

  const formatted = await DECISION_PROMPT.invoke({
    query: state.query,
  });

  // Invoke model; different providers may return string or AIMessage
  const raw = await model.invoke(formatted.toString());

  let text = '';
  if (typeof raw === 'string') {
    text = raw;
  } else if (raw && typeof (raw as any).content === 'string') {
    text = (raw as any).content;
  } else if (raw && Array.isArray((raw as any).content)) {
    // some models return content as array of parts
    text = (raw as any).content.map((p: any) => p?.text ?? p).join(' ');
  } else {
    text = String(raw ?? '');
  }

  const cleaned = text.trim().toLowerCase();

  const route: 'retrieve' | 'direct' =
    cleaned.includes('retrieve') ? 'retrieve' : 'direct';

  return { route };
}

/**
 * Direct answer path (when no retrieval is needed).
 */
async function answerQueryDirectly(
  state: typeof AgentStateAnnotation.State,
  config: RunnableConfig,
): Promise<typeof AgentStateAnnotation.Update> {
  const configuration = ensureAgentConfiguration(config);
  const model = await loadChatModel(configuration.queryModel);

  const userMsg = new HumanMessage(state.query);
  const response = await model.invoke([userMsg]);

  return { messages: [userMsg, response] };
}

/**
 * Router function for conditional edges.
 */
async function routeQuery(
  state: typeof AgentStateAnnotation.State,
): Promise<'retrieveDocuments' | 'directAnswer'> {
  const route = state.route;
  if (!route) throw new Error('Route is not set');

  if (route === 'retrieve') return 'retrieveDocuments';
  if (route === 'direct') return 'directAnswer';

  throw new Error(`Invalid route: ${route}`);
}

/**
 * Retrieve relevant documents for the query.
 */
async function retrieveDocuments(
  state: typeof AgentStateAnnotation.State,
  config: RunnableConfig,
): Promise<typeof AgentStateAnnotation.Update> {
  const retriever = await makeRetriever(config);
  const docs = await retriever.invoke(state.query);
  return { documents: docs };
}

/**
 * Generate an answer, using retrieved context if available.
 */
async function generateResponse(
  state: typeof AgentStateAnnotation.State,
  config: RunnableConfig,
): Promise<typeof AgentStateAnnotation.Update> {
  const configuration = ensureAgentConfiguration(config);
  const model = await loadChatModel(configuration.queryModel);

  const context = formatDocs(state.documents);

  const formatted = await ANSWER_PROMPT.invoke({
    question: state.query,
    context,
  });

  const userMsg = new HumanMessage(state.query);
  // Include the formatted prompt with context as a "human" message for simplicity.
  const promptMsg = new HumanMessage(formatted.toString());

  const history = [...state.messages, promptMsg];
  const ai = await model.invoke(history);

  return { messages: [userMsg, ai] };
}

/**
 * Build graph
 */
const builder = new StateGraph(
  AgentStateAnnotation,
  AgentConfigurationAnnotation,
)
  .addNode('retrieveDocuments', retrieveDocuments)
  .addNode('generateResponse', generateResponse)
  .addNode('checkQueryType', checkQueryType)
  .addNode('directAnswer', answerQueryDirectly)
  .addEdge(START, 'checkQueryType')
  .addConditionalEdges('checkQueryType', routeQuery, [
    'retrieveDocuments',
    'directAnswer',
  ])
  .addEdge('retrieveDocuments', 'generateResponse')
  .addEdge('generateResponse', END)
  .addEdge('directAnswer', END);

export const graph = builder.compile().withConfig({
  runName: 'RetrievalGraph',
});
