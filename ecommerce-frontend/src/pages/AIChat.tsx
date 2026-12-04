
import { useState } from 'react';
import api from '../api/axios';
import './AIChat.css';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

interface ChatResponse {
  success: boolean;
  userMessage: string;
  reply: string;
}

const suggestions = [
  'Show me laptops under ₹50,000',
  'Recommend some products',
  'Track my latest order',
  'Help me find a smartphone',
];

export default function AIChat() {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: 'assistant',
      content:
        "Hello! I'm ShopMate AI. I can help you find products, compare prices and track your orders. What are you looking for today?",
    },
  ]);

  const handleSend = async (text?: string) => {
    const question = (text ?? input).trim();

    if (!question || loading) return;

    const userMessage: Message = {
      id: Date.now(),
      role: 'user',
      content: question,
    };

    setMessages((previous) => [...previous, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await api.post<ChatResponse>(
        '/ai/agent/chat',
        { message: question },
      );

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: response.data.reply,
        },
      ]);
    } catch (error: any) {
      console.error('AI Chat Error:', error);

      const errorMessage =
        error.response?.data?.message ||
        'Unable to connect to ShopMate AI. Please try again.';

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: errorMessage,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-chat-page">
      <div className="ai-chat-container">
        <header className="ai-chat-header">
          <div className="ai-avatar">AI</div>
          <div>
            <h2>ShopMate AI</h2>
            <p>Your intelligent shopping assistant</p>
          </div>
          <span className="ai-online">Online</span>
        </header>

        <main className="ai-chat-messages">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`ai-message ${message.role}`}
            >
              <div className="ai-message-avatar">
                {message.role === 'assistant' ? 'AI' : 'You'}
              </div>

              <div className="ai-message-content">
                {message.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="ai-message assistant">
              <div className="ai-message-avatar">AI</div>
              <div className="ai-message-content">
                ShopMate is thinking...
              </div>
            </div>
          )}
        </main>

        <div className="ai-suggestions">
          <p>Try asking</p>

          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={loading}
              onClick={() => handleSend(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form
          className="ai-chat-input"
          onSubmit={(event) => {
            event.preventDefault();
            handleSend();
          }}
        >
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask me anything about shopping..."
            disabled={loading}
          />

          <button
            type="submit"
            disabled={!input.trim() || loading}
          >
            {loading ? 'Sending...' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
