import { useState } from 'react';
import type { FormEvent } from 'react';
import './App.css';
import { useNotifications } from './hooks/useNotifications';

function App() {
  const [tokenInput, setTokenInput] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const { notifications, unreadCount, connected, markAsRead, markAllAsRead, requestPermission } =
    useNotifications(token);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setToken(tokenInput.trim() ? tokenInput.trim() : null);
    requestPermission().catch(() => undefined);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>Notification Center</h1>
        <span className={`status ${connected ? 'online' : 'offline'}`}>
          {connected ? 'Online' : 'Offline'}
        </span>
      </header>

      <form className="token-form" onSubmit={handleSubmit}>
        <input
          value={tokenInput}
          onChange={event => setTokenInput(event.target.value)}
          placeholder="Paste JWT token"
        />
        <button type="submit">Connect</button>
      </form>

      <section className="actions">
        <button onClick={() => markAllAsRead()} disabled={!token || unreadCount === 0}>
          Mark all as read ({unreadCount})
        </button>
      </section>

      <section className="notifications">
        {notifications.length === 0 ? (
          <p>No notifications</p>
        ) : (
          notifications.map(item => (
            <article key={item.id} className={`notification ${item.isRead ? 'read' : 'unread'}`}>
              <div className="notification-header">
                <h2>{item.title}</h2>
                {!item.isRead && (
                  <button onClick={() => markAsRead(item.id)} disabled={!token}>
                    Mark as read
                  </button>
                )}
              </div>
              <p>{item.message}</p>
              <div className="meta">
                <span>{item.category ?? 'general'}</span>
                <span>{item.priority ?? 'normal'}</span>
                <span>
                  {item.createdAt
                    ? new Date(item.createdAt).toLocaleString()
                    : new Date().toLocaleString()}
                </span>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

export default App;
