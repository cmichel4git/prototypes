import React, { useState } from 'react';
import './App.css';
import './extension-style.css';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/';

function App() {
  const [message, setMessage] = useState('');
  const [response, setResponse] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    setLoading(true);
    setError('');
    setResponse('');

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ message }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed with status ${res.status}`);
      }

      setResponse(data.message);
    } catch (err) {
      setError(err.message || 'Failed to reach Catalog Copilot server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="App">
      <h2>Amdocs Catalog Copilot</h2>
      <div align="center">
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            className="b6"
            value={message}
            size="100"
            onChange={(e) => setMessage(e.target.value)}
            disabled={loading}
          />
          <button
            type="submit"
            className="button b4 button-type-primary button-theme-light"
            disabled={loading}
          >
            {loading ? 'Submitting...' : 'Submit'}
          </button>
        </form>
        {response && <div>Copilot: {response}</div>}
        {error && <div role="alert">Error: {error}</div>}
      </div>
    </div>
  );
}

export default App;
