'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@mktviewai/shared';
import { fetchApi } from '../../../lib/api-client';

interface ChatResponseData {
  reply: string;
  tokensUsed: number;
  promptTokens: number;
  completionTokens: number;
  provider: string;
  model: string;
}

interface ClientData {
  id: string;
  name: string;
  llmProvider: string;
  llmModel: string;
  connectivity?: { connected: boolean; error?: string | null };
}

export default function TenantChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [client, setClient] = useState<ClientData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastUsage, setLastUsage] = useState<{ tokens: number; model: string } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadActiveClient();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  async function loadActiveClient() {
    const res = await fetchApi<ClientData[]>('/tenants');
    if (res.success && res.data && res.data.length > 0) {
      const found = res.data[0];
      setClient(found);
      setMessages([
        {
          role: 'assistant',
          content:
            found.connectivity?.connected === false
              ? `Hola, soy tu asistente de inteligencia artificial (${found.llmProvider} / ${found.llmModel}).\n\nActualmente el servicio está pausado: ${found.connectivity.error || 'el proveedor no está disponible.'} Contacta a tu administrador para reactivarlo.`
              : `¡Hola! Soy tu asistente de inteligencia artificial (${found.llmProvider} / ${found.llmModel}). ¿En qué te puedo ayudar hoy?`,
          timestamp: new Date().toLocaleTimeString('es'),
        },
      ]);
    } else {
      setLoadError(res.error || 'No se pudo cargar tu servicio de IA.');
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !client || sending) return;

    const userMsg: ChatMessage = {
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString('es'),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const res = await fetchApi<ChatResponseData>(`/tenants/${client.id}/chat`, {
      method: 'POST',
      body: JSON.stringify({ message: text }),
    });

    setSending(false);

    if (res.success && res.data) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data!.reply,
          timestamp: new Date().toLocaleTimeString('es'),
        },
      ]);
      setLastUsage({ tokens: res.data.tokensUsed, model: res.data.model });
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `No pude procesar tu solicitud: ${res.error || 'Error desconocido'}`,
          timestamp: new Date().toLocaleTimeString('es'),
        },
      ]);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 130px)', maxHeight: '720px' }}>
      <div style={{ marginBottom: '16px' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>Chat Interactivo con tu IA</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '4px' }}>
          {client
            ? `Conectado a ${client.name} (${client.llmProvider} / ${client.llmModel})`
            : loadError || 'Cargando…'}
        </p>
      </div>

      <div className="chat-container" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div className="chat-messages" style={{ flex: 1, overflowY: 'auto' }}>
          {messages.map((m, idx) => (
            <div key={idx} className={`chat-bubble ${m.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}`} style={{ whiteSpace: 'pre-wrap' }}>
              <div style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: '4px' }}>
                {m.role === 'user' ? 'Tú' : 'Asistente'} • {m.timestamp}
              </div>
              <div>{m.content}</div>
            </div>
          ))}

          {sending && (
            <div className="chat-bubble chat-bubble-assistant">
              <span style={{ color: 'var(--text-muted)' }}>Escribiendo…</span>
            </div>
          )}

          {lastUsage && (
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              Última respuesta: {lastUsage.tokens.toLocaleString('es')} tokens · modelo {lastUsage.model}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className="chat-input-bar">
          <input
            type="text"
            className="form-input"
            placeholder="Escribe una instrucción para tu asistente de IA…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            style={{ borderRadius: '20px' }}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={sending || !input.trim()}
            style={{ borderRadius: '20px', padding: '0 24px' }}
          >
            {sending ? 'Enviando…' : 'Enviar'}
          </button>
        </form>
      </div>
    </div>
  );
}