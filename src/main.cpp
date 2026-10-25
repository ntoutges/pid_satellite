#include <Arduino.h>
#include <csch.h>
#include <rval.h>
#include <string.h>

#include <AsyncTCP.h>
#include <WiFi.h>
#include <ESPAsyncWebServer.h>

#include "pins.h"
#include "wifi_config.h"

#include "pages/picom_html.h"

bool onSet(rval_key_view_t key);
void onWsEvent(AsyncWebSocket* server, AsyncWebSocketClient* client, AwsEventType type, void* arg, uint8_t* data, size_t len);
void onIndexGet(AsyncWebServerRequest* request);
void csend(char c);

void t_rval(); // Service rval routine
void t_ws_cleanup(); // Service websocket cleanup

// Scheduler containers
csch_t sched;
csch_proc_t sched_buf[4];

// rval containers
cmd_entry_t entries[8];
uint8_t cmd_buffer[128];
cmd_t shell;
rval_t rv;
uint8_t rval_buffer[128];

// WiFi data
AsyncWebServer server(80);
AsyncWebSocket ws("/");

void setup() {
    Serial.begin(115200);
    Serial.println("Hello, World!");
    
    // Create WIFI AP
    WiFi.mode(WIFI_STA);
    WiFi.softAP(WIFI_SSID, WIFI_PASS);
    Serial.print("AP IP: ");
    Serial.println(WiFi.softAPIP());

    // Initialize Webserver + Websocket
    ws.onEvent(onWsEvent);
    server.addHandler(&ws);
    server.on("/", HTTP_GET, onIndexGet); // Listen for index path

    sched = csch_create(10, millis, sched_buf, sizeof(sched_buf) / sizeof(*sched_buf));
    shell = cmd(
        '!',
        entries, sizeof(entries) / sizeof(*entries),
        cmd_buffer, sizeof(cmd_buffer),
        csend
    );

    rval(
        &rv,
        &shell,
        rval_buffer, sizeof(rval_buffer),
        onSet, NULL
    );

    pinMode(MOTOR_A, OUTPUT);
    pinMode(MOTOR_B, OUTPUT);

    rval_decl_i16(&rv, "s", false);

    csch_task_fork(&sched, t_rval);
    csch_task_fork(&sched, t_ws_cleanup);

    server.begin();

    // Run scheduler
    while (1) {
        csch_tick(&sched);
    }
}

// Appease the linker
void loop() {}

void t_rval() {
    csch_cqueue(0);

    while (Serial.available()) {
        cmd_recv(&shell, Serial.read());
    }
}

void t_ws_cleanup() {
    csch_cqueue(csch_cms_to_ticks(5000)); // Periodically run every few seconds
    ws.cleanupClients();
}

bool onSet(rval_key_view_t key) {
    if (strncmp(key.chars, "s", key.length) == 0) {
        int16_t v = rval_get_i(&rv, "s");

        Serial.print("S = ");
        Serial.println(v);

        if (v > 0) {
            analogWrite(MOTOR_A, 0);
            analogWrite(MOTOR_B, v);
        }
        else {
            analogWrite(MOTOR_A, -v);
            analogWrite(MOTOR_B, 0);
        }

    }

    return true;
}

void onWsEvent(AsyncWebSocket* server, AsyncWebSocketClient* client, AwsEventType type, void* arg, uint8_t* data, size_t len) {
    switch (type) {
        // Logging
        case WS_EVT_CONNECT:
            Serial.print("[WebSocket] Connected: ");
            Serial.println(client->id());
            break;
        case WS_EVT_DISCONNECT:
            Serial.print("[WebSocket] Disconnected: ");
            Serial.println(client->id());
            break;

        // Handle messages
        case WS_EVT_DATA: {
            
            // Ingest all data
            for (size_t i = 0; i < len; i++) {
                cmd_recv(&shell, data[i]);
            }
            break;
        }
    }
}

void onIndexGet(AsyncWebServerRequest* request) {
    request->send(200, "text/html", picom_html);
}

void csend(char c) {
    Serial.print(c);
    ws.printfAll("%c", c);
}
