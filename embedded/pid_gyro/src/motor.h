#ifndef _MOTOR_H
#define _MOTOR_H

/**
 * @file src/motor.h
 * @author Nicholas T.
 * @copyright 2026 PiCO
 * @brief Manage the rotation motor
 * Allows a simple PWM value to be given and abstracts
 * away all the non-idealities of starting the motor
 * (specifically at low PWM values)
 */

#include <Arduino.h>
#include <csch.h>
#include <stdint.h>
#include <math.h>

#include "pins.h"

#define MOTOR_PULSE_THRESH 80   // Below threshold, quick pulse is applied to start motor
#define MOTOR_PULSE_MS 80       // Length of starting impulse
#define MOTOR_PULSE_AMP 80      // Amplitude of starting impulse
#define MOTOR_MIN_SPEED 40      // Minimum sustainable PWM value

typedef enum motor_state_t {
    MOTOR_S_IDLE,           // Idle state, motors running normally
    MOTOR_S_PULSE_START,    // Start pulse
    MOTOR_S_PULSE_STOP      // Stop pulse
} motor_state_t;


extern csch_t sched;

/**
 * Initialize the motor task.
 * Expects global `csch_t sched` to already be initialized and ready-to-use
 */
void motor_init();

/**
 * The main motor task. Add this to the `csch` scheduled tasks to begin running
 * Automagically scheduled by `motor_init`. Do _NOT_ create this task a second time externally
 */
void t_motor();

/**
 * Set the motor speed.
 * Negative values rotate the motor in the opposite direction
 * Passes the PWM value to an internal state machine to avoid
 * external code needint to understand/deal with the non-idealities of
 * real-world low-speed motor startup conditions
 * 
 * @param pwm The speed to run the motor at. Must be a value [-255, 255]
 * Set to 0 to stop the motor
 */
void motor_set(int16_t pwm);

#endif