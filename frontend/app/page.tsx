'use client';

import { useToast } from '@/hooks/use-toast';
import { useRef, useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Paperclip, ArrowUp, Loader2 } from 'lucide-react';
import { ExamplePrompts } from '@/components/example-prompts';
import { ChatMessage } from '@/components/chat-message';
import { FilePreview } from '@/components/file-preview';
import { client } from '@/lib/langgraph-client';
import {
  PDFDocument,
  RetrieveDocumentsNodeUpdates,
} from '@/types/graphTypes';

export default function Home() {
  const { toast } = useToast();
  const [messages, setMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string; sources?: PDFDocument[] }>
  >([]);
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const lastRetrievedDocsRef = useRef<PDFDocument[]>([]);

  // Initialize thread
  useEffect(() => {
    const initThread = async () => {
      if (threadId) return;
      try {
        const thread = await client.createThread();
        setThreadId(thread.thread_id);
      } catch (err) {
        console.error('Error creating thread:', err);
        toast({
          title: 'Thread creation failed',
          description:
            'Could not create a chat session. Double-check your LANGGRAPH_API_URL.' +
            String(err),
          variant: 'destructive',
        });
      }
    };
    initThread();
  }, []);

  // Scroll messages into view
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send user input to backend
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || !threadId || isLoading) return;

    if (abortControllerRef.current) abortControllerRef.current.abort();

    const userMessage = input.trim();
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: userMessage },
      { role: 'assistant', content: '' },
    ]);
    setInput('');
    setIsLoading(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    lastRetrievedDocsRef.current = [];

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMessage, threadId }),
        signal: abortController.signal,
      });

      if (!response.ok) throw new Error(`Server error: ${response.status}`);

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Stream reader not available');

      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n').filter(Boolean);

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const sseString = line.slice(6);

          let sseEvent: any;
          try {
            sseEvent = JSON.parse(sseString);
          } catch {
            continue;
          }

          const { event, data } = sseEvent;
          if (event === 'messages/partial') {
            if (Array.isArray(data)) {
              const last = data[data.length - 1];
              if (last?.type === 'ai') {
                const partialContent = last.content ?? '';
                if (typeof partialContent === 'string') {
                  setMessages((prev) => {
                    const copy = [...prev];
                    if (copy.at(-1)?.role === 'assistant') {
                      copy[copy.length - 1].content = partialContent;
                      copy[copy.length - 1].sources = lastRetrievedDocsRef.current;
                    }
                    return copy;
                  });
                }
              }
            }
          } else if (event === 'updates' && data?.retrieveDocuments) {
            lastRetrievedDocsRef.current = (
              data as RetrieveDocumentsNodeUpdates
            ).retrieveDocuments.documents as PDFDocument[];
          }
        }
      }
    } catch (err) {
      console.error('Error sending message:', err);
      toast({
        title: 'Message failed',
        description: String(err),
        variant: 'destructive',
      });
      setMessages((prev) => {
        const copy = [...prev];
        if (copy.at(-1)?.role === 'assistant') {
          copy[copy.length - 1].content = '⚠️ Something went wrong. Try again.';
        }
        return copy;
      });
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  // Handle file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    if (selected.some((f) => f.type !== 'application/pdf')) {
      toast({
        title: 'Invalid format',
        description: 'Only PDF files are supported.',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      selected.forEach((f) => formData.append('files', f));

      const res = await fetch('/api/ingest', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Upload failed');

      setFiles((prev) => [...prev, ...selected]);
      toast({ title: 'Upload successful', description: `${selected.length} file(s) ready.` });
    } catch (err) {
      toast({
        title: 'Upload failed',
        description: String(err),
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = (fileToRemove: File) => {
    setFiles((prev) => prev.filter((f) => f !== fileToRemove));
    toast({ title: 'Removed', description: `${fileToRemove.name} was removed.` });
  };

  return (
    <main className="flex min-h-screen flex-col items-center p-4 md:p-24 max-w-5xl mx-auto w-full">
      {messages.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-center font-medium text-gray-600 max-w-md">
            🔹 <b>RAG PDF Chatbot</b> lets you upload your PDF notes, papers, or reports
            and start a Q&A conversation instantly.  
            Try uploading a file and ask: <i>"Summarize this in 3 lines"</i>.
          </p>
          <ExamplePrompts onPromptSelect={setInput} />
        </div>
      ) : (
        <div className="w-full space-y-4 mb-20">
          {messages.map((msg, i) => (
            <ChatMessage key={i} message={msg} />
          ))}
          <div ref={messagesEndRef} />
        </div>
      )}

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background">
        <div className="max-w-5xl mx-auto space-y-4">
          {files.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {files.map((f, i) => (
                <FilePreview key={`${f.name}-${i}`} file={f} onRemove={() => handleRemoveFile(f)} />
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="flex gap-2 border rounded-md overflow-hidden bg-gray-50">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept=".pdf"
                multiple
                className="hidden"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="rounded-none h-12"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
              >
                {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
              </Button>
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isUploading ? 'Processing...' : 'Ask something about your PDF...'}
                className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 h-12 bg-transparent"
                disabled={isUploading || isLoading || !threadId}
              />
              <Button
                type="submit"
                size="icon"
                className="rounded-none h-12"
                disabled={!input.trim() || isUploading || isLoading || !threadId}
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
