
import { useState } from 'react';
import './AIChat.css';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  content: string;
}

const suggestions = [
  'Show me laptops under ₹50,000',
  'Recommend some products',
  'Track my latest order',
  'Help me find a smartphone',
];

export default function AIChat() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: 'assistant',
      content:
        "Hello! I'm ShopMate AI. I can help you find products, compare prices and track your orders. What are you looking for today?",
    },
  ]);

  const handleSend = () => {
    const question = input.trim();

    if (!question) return;

    const userMessage: Message = {
      id: Date.now(),
      role: 'user',
      content: question,
    };

    setMessages((previous) => [...previous, userMessage]);
    setInput('');

    // Temporary response until we connect the AI backend.
    setTimeout(() => {
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content:
            'Thanks for your question! I am currently being connected to the AI Agent service. Soon I will be able to help you with this request.',
        },
      ]);
    }, 500);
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
        </main>

        <div className="ai-suggestions">
          <p>Try asking</p>

          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => setInput(suggestion)}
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
          />

          <button type="submit" disabled={!input.trim()}>
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
