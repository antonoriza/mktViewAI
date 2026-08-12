'use client';

import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '@mktviewai/shared';
import { fetchApi } from '../../lib/api-client';

export default function TenantChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [client, setClient] = useState<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadActiveClient();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function loadActiveClient() {
    const res = await fetchApi<any[]>('/tenants');
    if (res.success && res.data && res.data.length > 0) {
      const storedId = localStorage.getItem('active_client_id');
      const found = res.data.find((c) => c.id === storedId) || res.data[0];
      setClient(found);

      setMessages([
        {
          role: 'assistant',
          content: `¡Hola! Soy tu asistente de Inteligencia Artificial mktView Engine (${found.llmProvider.toUpperCase()} / ${found.llmModel}). ¿En qué te puedo ayudar hoy?`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || !client || sending) return;

    const userText = input.trim();
    const userMsg: ChatMessage = {
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    const res = await fetchApi<any>(`/tenants/${client.id}/chat`, {
      method: 'POST',
      body: JSON.stringify({ message: userText }),
    });

    setSending(false);

    if (res.success && res.data) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.reply,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    } else {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `⚠️ Error de comunicación: ${res.error || 'No se pudo conectar con la IA.'}`,
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 130px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700 }}>Chat Interactivo con tu IA</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            {client ? `Conectado a ${client.name} (${client.llmProvider.toUpperCase()} / ${client.llmModel})` : 'Cargando...'}
          </p>
        </div>

        <span
          style={{
            padding: '4px 12px',
            borderRadius: '12px',
            fontSize: '0.75rem',
            fontWeight: 600,
            background: 'var(--accent-green-bg)',
            color: 'var(--accent-green)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
          }}
        >
          🟢 Canales de IA Activos
        </span>
      </div>

      <div className="chat-container">
        <div className="chat-messages">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`chat-bubble ${m.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}`}
            >
              <div style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: '4px' }}>
                {m.role === 'user' ? 'Tú' : 'mktView Engine'} • {m.timestamp}
              </div>
              <div>{m.content}</div>
            </div>
          ))}

          {sending && (
            <div className="chat-bubble chat-bubble-assistant">
              <span style={{ color: 'var(--accent-cyan)' }}>Tu asistente de IA está respondiendo...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className="chat-input-bar">
          <input
            type="text"
            className="form-input"
            placeholder="Escribe una instrucción para tu asistente de IA..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
            style={{ borderRadius: '20px' }}
          />
          <button type="submit" className="btn btn-primary" disabled={sending} style={{ borderRadius: '20px', padding: '0 24px' }}>
            Enviar 🚀
          </button>
        </form>
      </div>
    </div>
  );
}
