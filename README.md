
# 📘 RAG Chatbot AI – Chat with Your PDFs  

This repository contains a lightweight **Retrieval-Augmented Generation (RAG) chatbot** that allows you to upload PDFs and ask natural language questions about them.  

It is powered by:  
- ⚡ **LangGraph** – for orchestration (retrieval + response graph flows)  
- 🧠 **LangChain** – for embeddings & document handling  
- 🎨 **Next.js + Tailwind** – for the frontend UI  
- 🔍 **Vector stores** – Supabase or a local in-memory store  
- 🤖 **LLM Providers** – Ollama (default), OpenAI, or others  

---

## 🌟 Key Features
- 📂 Upload PDFs → Extracts text & embeddings for retrieval  
- 🔍 Query your documents with natural language  
- ⚡ Local & fast (OLLAMMA by default, so no API bills)  
- 📡 Realtime streaming responses in the chat UI  
- 🛠️ Swappable backends (Supabase / memory)  
- 🎨 Clean frontend (Next.js + Tailwind)  

---

## 🏗️ System Overview  

```ascii
┌───────────────┐   Upload PDFs   ┌────────────────────────┐
│ Frontend UI   │ ──────────────▶ │ Backend (LangGraph)    │
│ - Next.js     │                 │ - Ingestion Graph      │
│ - File Upload │ ◀────────────── │ - Store embeddings     │
└───────────────┘   Confirmation  └────────────────────────┘

┌───────────────┐   Ask Question  ┌────────────────────────┐
│ Frontend UI   │ ──────────────▶ │ Backend (LangGraph)    │
│ - Chat        │                 │ - Retrieval Graph      │
│ - SSE Stream  │ ◀────────────── │ - Answer Generation    │
└───────────────┘   Response      └────────────────────────┘
````

---

## 🔑 Prerequisites

* Node.js **v18+** (Node 20 recommended)
* Yarn or npm
* (Optional) Supabase project → if you want persistent embeddings
* (Optional) OpenAI API key → if you prefer OpenAI over Ollama
* Ollama installed locally → for free, offline inference

---

## ⚙️ Installation

1. Clone the repo:

```bash
git clone https://github.com/Kumarsunkad/rag-chatbot-ai.git
cd rag-chatbot-ai
```

2. Install dependencies:

```bash
yarn install
```

3. Configure environment variables (see below).

---

## 🔧 Environment Variables

### Frontend `.env`

```
NEXT_PUBLIC_LANGGRAPH_API_URL=http://localhost:2024
LANGGRAPH_INGESTION_ASSISTANT_ID=ingestion_graph
LANGGRAPH_RETRIEVAL_ASSISTANT_ID=retrieval_graph
```

### Backend `.env`

```
# If using Ollama
OLLAMA_HOST=http://localhost:11434

# If using OpenAI
OPENAI_API_KEY=your_openai_api_key

# (Optional) Supabase
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
```

---

## ▶️ Running Locally

### Start Backend

```bash
cd backend
npx langgraphjs dev
```

Runs backend on `http://localhost:2024`.

### Start Frontend

```bash
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 💡 Usage

1. Open the chat UI → [http://localhost:3000](http://localhost:3000)
2. Upload a PDF (via 📎 button)
3. Ask questions like:

   * *"Summarize this in 2 lines"*
   * *"What are the key points?"*
4. Chatbot will respond with context-aware answers.

---

## 🛠️ Customization

* Change retriever provider in `src/shared/retrieval.ts`
* Modify system prompts in `src/retrieval_graph/prompts.ts`
* Update frontend UI in `frontend/app/page.tsx`
* Switch between Ollama & OpenAI in `.env`

---

## 🚀 Deployment

* **Frontend** → Deploy to Vercel / Netlify
* **Backend** → Deploy to Railway / Render / LangGraph Cloud
* Make sure to set the environment variables correctly in deployment settings.

---

## 🛣️ Roadmap

* [ ] Support DOCX & TXT uploads
* [ ] Multi-user chat history
* [ ] Cloud deployment templates
* [ ] Persistent vector storage without Supabase

---

