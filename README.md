## Quick Start

### 1) Start the MQTT broker (WebSockets enabled)
```bash
cd broker
docker compose up -d
```
Broker ports:
- MQTT TCP: `1883`
- MQTT over WebSockets: `9001`

### 2) Run the C# simulator (.NET 8)
```bash
cd src/SensorSimulator
dotnet restore
dotnet run
```
> Set `BROKER_HOST`/`BROKER_PORT` env vars if not localhost:1883

### 3) Run the React dashboard
```bash
cd web/dashboard
npm install
npm run dev
# open http://localhost:5173
```

You should see live updates every ~2s. Stopping the simulator publishes its LWT automatically as `sensor_offline` (retained).

## Topics
- `home/livingroom/temperature` → `{ value, unit: "C", ts }`
- `home/livingroom/humidity`    → `{ value, unit: "%", ts }`
- `home/livingroom/status`      → `sensor_online` / `sensor_offline` (retained)

## Troubleshooting
- If the dashboard cannot connect, ensure broker is running and `listener 9001` (WebSockets) is enabled.
- Try: `mosquitto_sub -h localhost -t "home/livingroom/#" -v`
- On Windows, ensure Docker is allowed through the firewall.

## Notes
- This demo uses `allow_anonymous true` in Mosquitto for local dev.
- For production, add a password file and enable TLS (WSS) before exposing ports.


# IoT MQTT Sensor Simulator + React Dashboard

This is a ready-to-run project with:
- **Mosquitto** MQTT broker (with WebSockets) via Docker Compose
- **C# (.NET 8)** sensor simulator publishing random temperature & humidity
- **React (Vite)** dashboard subscribing over WebSockets and charting live data

## 📊 Architecture Overview

### High-Level MQTT Components

```
┌──────────────────────────────────────────────────────────────────────────┐
│                          MQTT Architecture                               │
└──────────────────────────────────────────────────────────────────────────┘

    ┌─────────────────────┐                      ┌──────────────────────┐
    │  C# Sensor          │                      │  React Dashboard     │
    │  Simulator          │                      │  (Web Browser)       │
    │  (Publisher)        │                      │  (Subscriber)        │
    └──────────┬──────────┘                      └───────────┬──────────┘
               │                                             │
               │ MQTT over TCP (port 1883)                   │ MQTT over WebSocket (port 9001)
               │                                             │
               │ PUBLISH messages:                           │ SUBSCRIBE to topics:
               │  • Temperature readings                     │  • home/livingroom/#
               │  • Humidity readings                        │
               │  • Status updates                           │
               │                                             │
               └────────────┐              ┌─────────────────┘
                            │              │
                            ▼              ▼
                   ┌────────────────────────────┐
                   │   MOSQUITTO MQTT BROKER    │
                   │   (Docker Container)       │
                   │                            │
                   │  • Message Router          │
                   │  • Topic Management        │
                   │  • QoS Handling            │
                   │  • Message Retention       │
                   │  • Last Will & Testament   │
                   └────────────────────────────┘
```

### Component Roles

**1. MQTT Broker (Mosquitto)**
- Acts as the central **message router** between publishers and subscribers
- Manages **topic hierarchy** (`home/livingroom/temperature`, etc.)
- Handles **Quality of Service (QoS)** levels for message delivery
- Stores **retained messages** (e.g., sensor status persists for new subscribers)
- Processes **Last Will and Testament (LWT)** messages when clients disconnect unexpectedly
- Supports both traditional TCP (port 1883) and WebSocket (port 9001) protocols

**2. Publisher (C# Sensor Simulator)**
- **Connects** to broker via MQTT over TCP
- **Publishes** sensor data to specific topics every 2 seconds
- Sets **LWT message** (`sensor_offline`) to notify subscribers if it crashes
- Uses **QoS 1** (at least once delivery) for reliable messaging
- Publishes **retained status** messages so new subscribers get latest state

**3. Subscriber (React Dashboard)**
- **Connects** to broker via MQTT over WebSockets (browser-compatible)
- **Subscribes** to topics using wildcards (`home/livingroom/#`)
- **Receives** real-time messages as they're published
- **Visualizes** data with live-updating charts
- Automatically **reconnects** if connection is lost

### MQTT Pub/Sub Pattern

```
Publishing Flow:
  Sensor → PUBLISH (topic + payload) → Broker → FORWARD → Subscribers

Subscription Flow:
  Dashboard → SUBSCRIBE (topic filter) → Broker → MATCH & DELIVER messages
```

### Key MQTT Concepts Used

- **Topics**: Hierarchical addressing (`home/livingroom/temperature`)
- **Pub/Sub**: Decoupled communication (publishers don't know subscribers)
- **QoS Levels**: Message delivery guarantees (0=at most once, 1=at least once, 2=exactly once)
- **Retained Messages**: Last message on topic persists for new subscribers
- **Last Will & Testament**: Automatic notification when client disconnects ungracefully
- **Clean Session**: Client doesn't persist session state between connections
