
import React, { useState, useEffect, useRef } from 'react';
import { Client } from '@gradio/client';
import { marked } from 'marked';
import './index.css';

// Hugging Face Gradio connection
let gradioClientPromise;

const getGradioClient = () => {
  if (!gradioClientPromise) {
    gradioClientPromise = Client.connect('Vijyot/cooking-gpt');
  }
  return gradioClientPromise;
};

function App() {
  // Load chat sessions
  const [sessions, setSessions] = useState(() => {
    const saved = localStorage.getItem('cooking-gpt-sessions-v2');

    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Local storage decode error', e);
      }
    }

    return [{
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [{
        role: 'bot',
        content: 'Hello Chef! 🍳 I am your Cooking AI assistant. Ask me for recipes, tips, or culinary advice.'
      }]
    }];
  });

  const [activeId, setActiveId] = useState(sessions[0]?.id || null);
  const [inputVal, setInputVal] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const chatEndRef = useRef(null);

  // Save sessions
  useEffect(() => {
    localStorage.setItem(
      'cooking-gpt-sessions-v2',
      JSON.stringify(sessions)
    );
  }, [sessions]);

  const activeSession =
    sessions.find(s => s.id === activeId) || sessions[0];

  const messages = activeSession ? activeSession.messages : [];

  // Scroll to latest message
  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end'
      });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, activeId]);

  // Create new chat
  const createNewChat = () => {
    const newSession = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [{
        role: 'bot',
        content: 'Hello Chef! 🍳 I am your Cooking AI assistant. Ask me for recipes, tips, or culinary advice.'
      }]
    };

    setSessions(prev => [newSession, ...prev]);
    setActiveId(newSession.id);
  };

  // Delete chat
  const deleteChat = (e, id) => {
    e.stopPropagation();

    setSessions(prev => {
      const updated = prev.filter(s => s.id !== id);

      if (updated.length === 0) {
        const fallback = {
          id: Date.now().toString(),
          title: 'New Chat',
          messages: [{
            role: 'bot',
            content: "Hello Chef! 🍳 Let's start a new cooking journey."
          }]
        };

        setActiveId(fallback.id);
        return [fallback];
      }

      if (id === activeId) {
        setActiveId(updated[0].id);
      }

      return updated;
    });
  };

  // Update chat messages
  const updateSessionMessages = (newMessages, updateTitle = null) => {
    setSessions(prev => prev.map(s => {
      if (s.id === activeId) {
        return {
          ...s,
          messages: newMessages,
          title: updateTitle || s.title
        };
      }

      return s;
    }));
  };

  // Send message to Hugging Face
  const sendMessage = async (text) => {
    if (!text.trim() || isTyping) return;

    const userMsg = text.trim();

    setInputVal('');
    setIsTyping(true);

    let newTitle = null;

    if (
      activeSession.title === 'New Chat' &&
      messages.length <= 1
    ) {
      newTitle =
        userMsg.substring(0, 30) +
        (userMsg.length > 30 ? '...' : '');
    }

    const nextMessages = [
      ...messages,
      { role: 'user', content: userMsg }
    ];

    updateSessionMessages(nextMessages, newTitle);

    try {
      const client = await getGradioClient();

      const result = await client.predict(
        '/generate_response',
        [userMsg]
      );

      const answer = result.data?.[0];

      if (typeof answer !== 'string') {
        throw new Error('Invalid response from Cooking GPT');
      }

      updateSessionMessages([
        ...nextMessages,
        { role: 'bot', content: answer }
      ]);

    } catch (error) {
      console.error('Cooking GPT error:', error);

      // Allow retry if the connection failed
      if (
        error.message?.toLowerCase().includes('fetch') ||
        error.message?.toLowerCase().includes('network')
      ) {
        gradioClientPromise = null;
      }

      updateSessionMessages([
        ...nextMessages,
        {
          role: 'bot',
          content: `Sorry, something went wrong: ${error.message}. Please try again.`
        }
      ]);

    } finally {
      setIsTyping(false);
    }
  };

  // Enter key handling
  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      sendMessage(inputVal);
    }
  };

  // Example questions
  const examples = [
    'How to make a simple roti?',
    'Butter chicken ingredients?',
    'Steps for dal tadka?',
    'How to make samosa?'
  ];

  return (
    <div className="layout">

      <div className="bg-glow"></div>

      <div className="app-container">

        {/* Sidebar */}
        <aside className="sidebar">

          <button
            className="new-chat-btn"
            onClick={createNewChat}
          >
            <svg viewBox="0 0 24 24" width="18" height="18">
              <path
                fill="currentColor"
                d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"
              />
            </svg>
            New Recipe Concept
          </button>

          <div className="session-list">

            <span className="session-header">
              Chat History
            </span>

            {sessions.map(s => (
              <div
                key={s.id}
                className={`session-item ${s.id === activeId ? 'active' : ''}`}
                onClick={() => setActiveId(s.id)}
              >

                <div className="session-title">
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <path
                      fill="currentColor"
                      d="M2 22v-4.6q0-.85.6-1.45t1.45-.6h3v-2H4q-.825 0-1.412-.587T2 11.35V4q0-.825.588-1.412T4 2h16q.825 0 1.413.588T22 4v7.35q0 .825-.587 1.413T20 13.35h-3v2h3q.85 0 1.45.6t.6 1.45V22l-4-3H6z"
                    />
                  </svg>

                  <span>{s.title}</span>
                </div>

                <button
                  className="del-btn"
                  onClick={(e) => deleteChat(e, s.id)}
                  title="Delete chat"
                >
                  &times;
                </button>

              </div>
            ))}

          </div>
        </aside>

        {/* Main Chat */}
        <main className="main-chat-area">

          <div className="chat-box-wrapper">

            <div className="chat-box">

              <header className="header">
                <h1>Cooking AI Chef</h1>
                <p>Powered by Fine-Tuned Cooking LLM</p>
              </header>

              {/* Messages */}
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`message ${msg.role}`}
                >
                  {msg.role === 'bot' ? (
                    <div
                      className="markdown-content"
                      dangerouslySetInnerHTML={{
                        __html: marked.parse(
                          String(msg.content || '')
                        )
                      }}
                    />
                  ) : (
                    String(msg.content || '')
                  )}
                </div>
              ))}

              {/* Typing indicator */}
              {isTyping && (
                <div className="message bot">
                  <div className="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              )}

              {/* Example questions */}
              {messages.length === 1 && (
                <div className="intro-container">

                  <div className="examples-grid">

                    {examples.map((ex, idx) => (
                      <button
                        key={idx}
                        className="example-btn"
                        onClick={() => sendMessage(ex)}
                        disabled={isTyping}
                      >
                        {ex}
                      </button>
                    ))}

                  </div>

                </div>
              )}

              <div ref={chatEndRef} />

            </div>
          </div>

          {/* Input Area */}
          <div className="input-area-wrapper">

            <div className="input-area">

              <input
                type="text"
                className="input-field"
                placeholder="Type your recipe request here..."
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                onKeyDown={handleKeyPress}
                disabled={isTyping}
              />

              <button
                className="send-button"
                onClick={() => sendMessage(inputVal)}
                disabled={isTyping || !inputVal.trim()}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M2,21L23,12L2,3V10L17,12L2,14V21Z" />
                </svg>
              </button>

            </div>
          </div>

        </main>
      </div>
    </div>
  );
}

export default App;



