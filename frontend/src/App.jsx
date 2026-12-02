import React, { useState, useEffect, useRef } from 'react';
import { marked } from 'marked';
import './index.css';

function App() {
  // Load sessions from localStorage or initialize with a default session
  const [sessions, setSessions] = useState(() => {
    const saved = localStorage.getItem('cooking-gpt-sessions-v2');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Local storage decode error", e);
      }
    }
    return [{
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [{ role: 'bot', content: 'Hello Chef! ðŸ³ I am your Cooking AI assistant. Ask me for any recipes, tips, or culinary advice.' }]
    }];
  });

  const [activeId, setActiveId] = useState(sessions[0]?.id || null);
  const [inputVal, setInputVal] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef(null);

  // Sync state to local storage whenever sessions update
  useEffect(() => {
    localStorage.setItem('cooking-gpt-sessions-v2', JSON.stringify(sessions));
  }, [sessions]);

  const activeSession = sessions.find(s => s.id === activeId) || sessions[0];
  const messages = activeSession ? activeSession.messages : [];

  const scrollToBottom = () => {
    setTimeout(() => {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, activeId]);

  const createNewChat = () => {
    const newSession = {
      id: Date.now().toString(),
      title: 'New Chat',
      messages: [{ role: 'bot', content: 'Hello Chef! ðŸ³ I am your Cooking AI assistant. Ask me for any recipes, tips, or culinary advice.' }]
    };
    setSessions(prev => [newSession, ...prev]);
    setActiveId(newSession.id);
  };

  const deleteChat = (e, id) => {
    e.stopPropagation(); // prevent switching to it
    setSessions(prev => {
      const updated = prev.filter(s => s.id !== id);
      if (updated.length === 0) {
        // If empty, auto-create a new one
        const fallback = {
          id: Date.now().toString(),
          title: 'New Chat',
          messages: [{ role: 'bot', content: 'Hello Chef! ðŸ³ Let\'s start a new cooking journey.' }]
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

  const updateSessionMessages = (newMessages, updateTitle = null) => {
    setSessions(prev => prev.map(s => {
      if (s.id === activeId) {
        return {
          ...s,
          messages: newMessages,
          title: updateTitle ? updateTitle : s.title
        };
      }
      return s;
    }));
  };

  const sendMessage = async (text) => {
    if (!text.trim() || isTyping) return;
    
    let userMsg = text.trim();
    setInputVal('');
    setIsTyping(true);

    // If this is the first real question in a "New Chat", rename the title
    let newTitle = null;
    if (activeSession.title === 'New Chat' && messages.length <= 1) {
      newTitle = userMsg.substring(0, 30) + (userMsg.length > 30 ? "..." : "");
    }

    const nextMessages = [...messages, { role: 'user', content: userMsg }];
    updateSessionMessages(nextMessages, newTitle);

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg })
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const data = await response.json();
      updateSessionMessages([...nextMessages, { role: 'bot', content: data.response }]);
      
    } catch (error) {
      console.error(error);
      updateSessionMessages([...nextMessages, { 
        role: 'bot', 
        content: `âŒ Sorry, something went wrong: ${error.message}. Is your local API running?` 
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') {
      sendMessage(inputVal);
    }
  };

  const examples = [
    "How to make a simple roti?",
    "Butter chicken ingredients?",
    "Steps for dal tadka?",
    "How to make samosa?"
  ];

  return (
    <div className="layout">
      {/* Dynamic Background */}
      <div className="bg-glow"></div>

      <div className="app-container">
        {/* Sidebar */}
        <aside className="sidebar">
          <button className="new-chat-btn" onClick={createNewChat}>
             <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
             New Recipe Concept
          </button>
          
          <div className="session-list">
            <span className="session-header">Chat History</span>
            {sessions.map(s => (
              <div 
                key={s.id} 
                className={`session-item ${s.id === activeId ? 'active' : ''}`}
                onClick={() => setActiveId(s.id)}
              >
                <div className="session-title">
                  <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M2 22v-4.6q0-.85.6-1.45t1.45-.6h3v-2H4q-.825 0-1.412-.587T2 11.35V4q0-.825.588-1.412T4 2h16q.825 0 1.413.588T22 4v7.35q0 .825-.587 1.413T20 13.35h-3v2h3q.85 0 1.45.6t.6 1.45V22l-4-3H6z"/></svg>
                  <span>{s.title}</span>
                </div>
                <button className="del-btn" onClick={(e) => deleteChat(e, s.id)} title="Delete chat">
                   &times;
                </button>
              </div>
            ))}
          </div>
        </aside>

        <main className="main-chat-area">
          <div className="chat-box-wrapper">
            <div className="chat-box">
              <header className="header">
                <h1>Cooking AI Chef</h1>
                <p>Powered by Local Fine-Tuned LLM</p>
              </header>

              {messages.map((msg, idx) => (
              <div key={idx} className={`message ${msg.role}`}>
                {msg.role === 'bot' ? (
                    <div className="markdown-content" dangerouslySetInnerHTML={{ __html: marked.parse(String(msg.content || "")) }} />
                ) : (
                    String(msg.content || "")
                )}
              </div>
            ))}
            
            {isTyping && (
              <div className="message bot">
                <div className="typing-indicator">
                  <span></span><span></span><span></span>
                </div>
              </div>
            )}
            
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


