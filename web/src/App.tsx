
import React from 'react';
import Dashboard from './components/Dashboard';

export default function App() {
  return (
    <div style={{ padding: 16, fontFamily: 'system-ui' }}>
      <h2>IoT Sensor Dashboard (MQTT)</h2>
      <Dashboard />
      <p style={{ marginTop: 8, color: '#666' }}>
        Broker: ws://localhost:9001 • Topics: home/livingroom/temperature, humidity, status
      </p>
    </div>
  );
}
