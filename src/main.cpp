#include <Arduino.h>
#include <csch.h>
#include <rval.h>
#include <string.h>

#include "pins.h"

bool onSet(rval_key_view_t key);

void t_rval(); // Service rval routine

// Scheduler containers
csch_t sched;
csch_proc_t sched_buf[4];

// rval containers
cmd_entry_t entries[8];
uint8_t cmd_buffer[128];
cmd_t shell;

rval_t rv;
uint8_t rval_buffer[128];

void setup() {
    Serial.begin(115200);

    sched = csch_create(10, millis, sched_buf, sizeof(sched_buf) / sizeof(*sched_buf));
    shell = cmd(
        '!',
        entries, sizeof(entries) / sizeof(*entries),
        cmd_buffer, sizeof(cmd_buffer),
        NULL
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
