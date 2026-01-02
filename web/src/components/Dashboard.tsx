
import React, { useEffect, useMemo, useRef, useState } from 'react';
// Use browser bundle of mqtt:
import mqtt from 'mqtt/dist/mqtt.min.js';
import {
  LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

type Sample = { ts: string; temp?: number; hum?: number };

const BROKER_URL = (import.meta as any).env.VITE_BROKER_URL ?? 'ws://localhost:9001';
const STATUS_TOPIC = 'home/livingroom/status';
const TEMP_TOPIC = 'home/livingroom/temperature';
const HUM_TOPIC  = 'home/livingroom/humidity';

export default function Dashboard() {
  const [status, setStatus] = useState<string>('disconnected');
  const [connected, setConnected] = useState(false);
  const [samples, setSamples] = useState<Sample[]>([]);
  const clientRef = useRef<mqtt.MqttClient | null>(null);

  useEffect(() => {
    const client = mqtt.connect(BROKER_URL, {
      clientId: 'dashboard-' + Math.random().toString(16).slice(2),
      reconnectPeriod: 2000,
      keepalive: 30,
      clean: true,
    });

    clientRef.current = client;

    client.on('connect', () => {
      setConnected(true);
      client.subscribe([STATUS_TOPIC, TEMP_TOPIC, HUM_TOPIC], { qos: 1 });
    });

    client.on('reconnect', () => setStatus('reconnecting...'));
    client.on('close', () => setConnected(false));
    client.on('error', (err: any) => console.error('MQTT error', err));

    client.on('message', (topic: string, payload: Buffer) => {
      const text = payload.toString();
      if (topic === STATUS_TOPIC) {
        setStatus(text);
        return;
      }
      try {
        const obj = JSON.parse(text);
        const ts = obj.ts ?? new Date().toISOString();
        setSamples(prev => {
          const last = prev.slice(-300);
          const sample: Sample = { ts };
          if (topic === TEMP_TOPIC) sample.temp = obj.value;
          if (topic === HUM_TOPIC)  sample.hum  = obj.value;
          if (last.length && last[last.length - 1].ts === ts) {
            const merged = { ...last[last.length - 1], ...sample };
            return [...last.slice(0, -1), merged];
          }
          return [...last, sample];
        });
      } catch (e) {
        console.warn('Invalid JSON on', topic, text);
      }
    });

    return () => { client.end(true); };
  }, []);

  const latestTemp = useMemo(() => [...samples].reverse().find(s => s.temp !== undefined)?.temp, [samples]);
  const latestHum  = useMemo(() => [...samples].reverse().find(s => s.hum  !== undefined)?.hum,  [samples]);

  return (
    <div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 16 }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: connected ? (status === 'sensor_online' ? 'green' : 'orange') : 'red' }} />
        <strong>Device Status:</strong> <code>{status}</code>
        <span>•</span>
        <strong>Temp:</strong> <code>{latestTemp ?? '-'}</code> °C
        <span>•</span>
        <strong>Humidity:</strong> <code>{latestHum ?? '-'}</code> %
      </div>

      <ResponsiveContainer width="100%" height={360}>
        <LineChart data={samples}>
          <CartesianGrid stroke="#ccc" />
          <XAxis dataKey="ts" tickFormatter={(v) => new Date(v).toLocaleTimeString()} />
          <YAxis yAxisId="left" label={{ value: '°C', angle: -90, position: 'insideLeft' }} />
          <YAxis yAxisId="right" orientation="right" label={{ value: '%', angle: 90, position: 'insideRight' }} />
          <Tooltip />
          <Legend />
          <Line yAxisId="left" type="monotone" dataKey="temp" stroke="#e74c3c" dot={false} name="Temperature (°C)" />
          <Line yAxisId="right" type="monotone" dataKey="hum" stroke="#3498db" dot={false} name="Humidity (%)" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
