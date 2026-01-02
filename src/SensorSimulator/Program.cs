using System.Text.Json;
using MQTTnet;
using MQTTnet.Client;
using MQTTnet.Protocol;

class Program
{
    static async Task Main(string[] args)
    {
        var brokerHost = Environment.GetEnvironmentVariable("BROKER_HOST") ?? "localhost";
        var brokerPort = int.TryParse(Environment.GetEnvironmentVariable("BROKER_PORT"), out var p) ? p : 1883;

        var clientId = $"sensor-sim-{Environment.MachineName}-{Guid.NewGuid().ToString("N").Substring(0,6)}";
        var factory = new MqttFactory();
        using var client = factory.CreateMqttClient();

        var options = new MqttClientOptionsBuilder()
            .WithClientId(clientId)
            .WithTcpServer(brokerHost, brokerPort)
            .WithCleanSession()
            .WithWillTopic("home/livingroom/status")
            .WithWillPayload("sensor_offline")
            .WithWillQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
            .WithWillRetain(true)
            .Build();

        var cts = new CancellationTokenSource();
        Console.CancelKeyPress += (s, e) => { e.Cancel = true; cts.Cancel(); Console.WriteLine("Stopping..."); };

        client.DisconnectedAsync += async e =>
        {
            Console.WriteLine($"MQTT disconnected: {e.Reason}");
            await Task.Delay(TimeSpan.FromSeconds(2));
            try { await client.ConnectAsync(options, CancellationToken.None); }
            catch (Exception ex) { Console.WriteLine($"Reconnect failed: {ex.Message}"); }
        };

        await client.ConnectAsync(options, CancellationToken.None);
        Console.WriteLine($"Connected to MQTT broker {brokerHost}:{brokerPort} with clientId={clientId}");

        await client.PublishAsync(new MqttApplicationMessageBuilder()
            .WithTopic("home/livingroom/status")
            .WithPayload("sensor_online")
            .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
            .WithRetainFlag(true)
            .Build());

        var rnd = new Random();
        var tempTopic = "home/livingroom/temperature";
        var humTopic  = "home/livingroom/humidity";

        try
        {
            while (!cts.IsCancellationRequested)
            {
                var ts = DateTimeOffset.UtcNow;
                var temp = Math.Round(20 + rnd.NextDouble() * 10, 2);   // 20..30 C
                var hum  = Math.Round(40 + rnd.NextDouble() * 20, 2);   // 40..60 %

                var tempPayload = JsonSerializer.Serialize(new { value = temp, unit = "C", ts });
                var humPayload  = JsonSerializer.Serialize(new { value = hum,  unit = "%", ts });

                await client.PublishAsync(new MqttApplicationMessageBuilder()
                    .WithTopic(tempTopic)
                    .WithPayload(tempPayload)
                    .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
                    .WithRetainFlag(false)
                    .Build(), cts.Token);

                await client.PublishAsync(new MqttApplicationMessageBuilder()
                    .WithTopic(humTopic)
                    .WithPayload(humPayload)
                    .WithQualityOfServiceLevel(MqttQualityOfServiceLevel.AtLeastOnce)
                    .WithRetainFlag(false)
                    .Build(), cts.Token);

                Console.WriteLine($"{ts:HH:mm:ss} temp={temp}C hum={hum}%");
                await Task.Delay(TimeSpan.FromSeconds(2), cts.Token);
            }
        }
        catch (TaskCanceledException) { }
        finally
        {
            try { await client.DisconnectAsync(); } catch { }
            Console.WriteLine("Simulator stopped.");
        }
    }
}
