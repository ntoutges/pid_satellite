# Single Axis Attitude Controlled Satellite

Authors: *Fox Martin, Nicholas T.*

## Introduction

The project is a control system demonstration using a satellite as a vehicle for the demonstration.  The demonstration clearly shows that the satellite is capable of autonomously controlling its pointing direction by correcting for environmental disturbances and changing its pointing direction when commanded.

The satellite project started because Fox Martin, a student in control systems, had an interest in satellites and wanted to learn the systems that controlled their attitude/pointing direction. The idea was then matured with Dr. Santo’s guidance to turn the project into a demonstration for incoming freshmen and students. Finally, with the support of another control systems student, Nicholas Toutges, who has expertise in software and hardware selection, the project was completed.

The main challenges/questions when starting the project were:

- How to measure the pointing direction of the satellite reliably

- How to mount the satellite for near frictionless single axis rotation

- How to implement a PID controller into a C embedded system

The satellite project uses the concept of conservation of angular momentum to control the attitude of the satellite.

Plainly, as the wheel on the satellite spins faster, the satellite must maintain equilibrium of angular momentum, so the satellite will spin in the opposite direction of the spinning wheel. Equally, as the wheel slows down, the satellite will spin in the same direction as the wheel. By using these basic principles, the attitude of the satellite is controlled without external forces.

Requirements:

- The satellite shall be suspended with no additional external connections

- The satellite shall use PID to maintain or change pointing direction to ±5° within 10s

- The satellite shall receive PID and direction commands wirelessly

- The satellite shall use a reaction wheel design to control pointing \## \## Methodology This section describes the final design decisions, and the constraints that lead to them. \### \### System Design The final system has been designed to be fully wirelessly operated, relying on an internal battery for power and using WiFi/WebSockets to be commanded by an outside operator.

We used a simple PID controller to maintain our rotational position about one axis, with the input coming from an assumed reliable rotation sensor, and the output being fed into the power control for a motor.

The system has been designed specifically around run-time customizability and experimentation, with the PID controller’s coefficients being changeable on-the-fly. Given optimal software tuning, the system has been designed to reach a steady state error of ±5°,10 seconds after some perturbation.

### Hardware

This section details the electronics required to make the satellite function.

#### BOM

The satellite was designed to be relatively cheap to construct. As such, the electronic components are inexpensive off-the-shelf components, as listed below in the *Bill of Materials*

| **Component** | **Qty** | **Purchase** |
|----|----|----|
| Seeed Studio ESP32-C3 | 1 | https://www.seeedstudio.com/Seeed-XIAO-ESP32C3-p-5431.html |
| MT3608 3A Boost Converter | 1 | https://www.amazon.com/dp/B089JYBF25 |
| 3.7V - 5V Boost Converter | 1 | https://www.amazon.com/dp/B09D3G96KZ |
| DRV8833 Motor Driver | 1 | https://www.amazon.com/KOOBOOK-DRV8833-Module-Bridge-Controller/dp/B07S4FVY9M |
| 3000 mAh 1S LiPO | 1 | https://www.amazon.com/dp/B0FR8XSXX6 |
| Rocker Switch | 1 | https://www.amazon.com/dp/B07S2QJKTX |
| 5V USB-C Input | 1 | https://www.amazon.com/dp/B0CB395L99 |
| BMO085 IMU | 1 | https://www.adafruit.com/product/4754?srsltid=AY6E9632EN_pgAJTLT0VLPCzzUHJyazYU5KGiPspbRlq0h91wQEpnQ36 |
| TT Motor | 1 | https://www.amazon.com/ACEIRMC-Magnetic-Electric-Vibration-Products/dp/B098Q5MMSH/ |

*Note that standard consumables, such as pin headers and JST connectors, are* NOT *included in the* *BOM*.

*Note that the MT3608 Boost converter must be tuned to 10V specifically, using the trim attached potentiometer, and the* *5V boost converter must be configured to output 5V by opening the* A*,* B *connections on the board*.

#### Circuit

Below is the circuit diagram used by the satellite.

![](./report/14f4250e2e7e7e09a5efc525ad306d77d9679c6f.png)

*Figure M1: Circuit diagram used* *in the satellite, from* `kicad/satellite.kicad_pro`

The following components are associated with the ports in the above image:

| **Port** | **Component**    |
|----------|------------------|
| PWR      | 5V USB-C Input   |
| BATT     | 3000 mAh 1S LiPO |
| MOTOR    | TT Motor         |
| I2C      | BNO085           |

*Any connections not listed are unused and planned for future expandability of the device.*

### Software

The code for the satellite is built atop the PlatformIO/Arduino framework, using the [csch.h](https://github.com/ntoutges/csch) cooperative scheduler for multitasking, running an [rval](https://github.com/ntoutges/rval) instance for remote configuration.

All code is available under `embedded/pid_gyro`.

The code’s entry point lives in `main.cpp`, at the ``` void  ``setup``() ``` function. This code initializes the following modules:

- Serial communication (UART for wired debugging, I2C for rotation sensor telemetry)

- rval/cmd (Remote value modification/remote runtime command execution)

- pid (The all-important PID controller)

- Motor FSM (Used to control the simple DC motor and avoid stall conditions)

- debug (Hosts a WiFi  network and website for remote control)

Once all initialization is complete, the scheduler begins running.

#### System Execution Loop

The PID controller’s main execution entry point is located in the `main.cpp` file, at the `t_controller` method. While the controller is running, this method is ideally called at a rate of 1 kHz. This loop performs the following sequence:

1.  Compute the error as the difference between our desired and actual rotation

2.  Clamp error in the range \[-180, 180)

3.  Compute the PID system’s output given the error and time since the last tick

4.  Clamp the PID system’s output to be an integer in the range \[-255, 255\]

5.  Update the motor speed with the clamped output

For debugging/visualization purposes, many of these values are exposed via the `rval` interface for remote modification/viewing.

#### Remote Values

This section contains an index of all used **R**emote **VAL**ue values.

*Values can be requested to be changed by the user using the command* `!req <key> <new value>`, and read/resolved using `!res <key>` ., via the web-based terminal.

| **Key** | **Description** |
|----|----|
| s | Set the raw motor speed. If the controller is running, this value is immediately overwritten with the PID controller’s output (use `!stop` to stop the main controller before attempting to use) |
| rot | The desired rotation, as mandated by the user |
| crot | The current rotation of the satellite. Output iff bit 0 of the `lpt` value is set |
| p | The Kp coefficient, for the PID controller |
| i | The Ki coefficient, for the PID controller |
| d | The Kd coefficient, for the PID controller |
| out | The value produced by the PID controller, before being rounded and clamped for the motor controller. Output iff bit 2 of the `lpt` value is set |
| err | The error value, computed as the delta between the desired and current rotation. Output iff bit 1 of the `lpt` value is set |
| lpt | Used to control what real-time rval values to monitor |

#### Structure

The code is heavily structured. The main module contains the application-specific code, importing all generic modules for the PID controller, motor controller, rotation sensing, etc.

### Assembly

1.  Manufacture the PCB, such that the substrate board has dimensions 71.6 mm x 101.5 mm x 1.35 mm

2.  Using a 3D printer, print out all required components, under the `Models` directory. While we used PLA filament, the exact plastic used is unimportant

3.  Glue all cores, solar panels, and satellite dish into the case, following the design shown under `Model/Final/Models/inal_Sat_Assembly_2.step`

4.  Solder all components on the PCB, following the KiCAD schematic

5.  Solder leads onto all external components:

- 4 wires onto the 3.3V, SCL, SDA, GND ports of the BMO085

- 2 wires onto the +5V, GND ports of the USB connector

1.  Using a heat gun, soften the screw area of all holder components with a screw hole, and insert 1x M5x08 5mm grub screw. The plastic must be soft enough for the screw to deform, but not so soft that the plastic melts

2.  Insert the rocker switch into the rocker holder, and attach the included spade connectors to the switch

3.  Insert all boards into their associated board holders

4.  Insert and glue the USB port into its hole at the bottom of the case

5.  Insert all component holders into their associated cores, as shown under `assembly.step`. For components with an available screw, tighten the screw to secure the holder to the core

6.  Plug all components into the main board

7.  Loop string through all 4 mounting holes to create the mount, ensuring that all used lengths converge to a single thread used to hang the satellite. Failure to let all strings converge before the hanging loop may result in the device’s motor saturating or being unable to rotate due to the added resistance

### Validation

The following subsections list methods to ensure the satellite is functioning properly

#### Connection

1.  Turn on the satellite, and connect to the WiFi network named `PID Satellite`

2.  In your device’s WiFi  settings, go to “Manage your router”. This will open the satellite’s web interface in your preferred browser

3.  Set the desired rotation by pressing anywhere around the arrow (indicating the satellite’s orientation). A secondary dot should follow afterwards, indicating the satellite and your device are properly communicating

#### Saturation Avoidance

*Ensure the motors avoid saturation (rotating at maximum speed) when* *maintaining* *steady* *state.*

1.  Hang the finalized assembly s.t. It can rotate freely, with minimal resistance

2.  Turn on the device, connect to the WiFi created network `PID Satellite`, and navigate to the web interface described in the above `Connection` section

3.  Configure the PID values. On mobile, these are hidden away by default, and must be explicitly accessed by clicking on the drawer at the top of

4.  Set your P, I, D values to 1, 0.2, 0.2 respectively (known good values with minimal overshoot)

5.  Click the `Restart` button in the PID menu to reset the internal PID state

6.  Let the counterweight spin up as the satellite rotates itself to point in its desired direction

7.  Let the satellite sit for 1 minute

8.  If the satellite is still pointing towards its desired direction (as indicated on the web interface), the motors have not saturated, indicating that the counterweight is sufficiently large

## Results and Discussion

The satellite can maintain its attitude within ±5° with no external forces and correct its attitude to ±5° within 10s after an external force or direction change input.

Below are the plots of the satellite’s error, PID system output/actuator input, and absolute rotation in 3d space, when various perturbances were applied to the system.

![](./report/a6f76eaa00af780871f8dcb86793023acf463605.png)

*Figure R.1: Resulting measurements and outputs when satellite* *rotation is in steady state. Note that the increasing PID output is likely due to the minor torque caused by the string used to hang the device.* *Clearly, error is within the* *±5° bounds.*

![](./report/b3f6482578603974af74304b0bf8f5bc983ac355.png)

*Figure R.2: Resulting measurements and outputs* *of the satellite rotation after a* *45°* *step* *perturbation* *is applied.*

![](./report/1120365bd8fcca5f104dd8de5382aeccd4e9c5cb.png)

*Figure R.3: Resulting measurements and outputs of the satellite rotation after a* *90° step perturbation is applied.*

![](./report/c2bd4f9edfff21d9c5f57fea67db0b7281539ec2.png)

*Figure R.4: Resulting measurements and outputs of the satellite rotation after a 180° step perturbation is applied.*

![](./report/de5a653e1ed09f5e0ee2ca384bce9b26088d8860.png)

*Figure R.5: Resulting measurements and outputs of the satellite rotation* *while* *attempting to match a* *continuous* *45°* *stepped* *ramp* *input.* *Every ~0.75s, the desired* *rotation was increased by 45°.* *Note that each spike* *in the error graph is caused* *by the start of each step.*

From the plots, clearly the worst-case input for the satellite system is a 180° step input. Under even these conditions, the satellite is able to attain its steady state of ±5° in 10s, passing the design requirements.

The main challenges experienced throughout the project started and ended with hardware. At the beginning, the initial prototype was designed with an MPU-6050 gyroscope that provided angular acceleration rates. The angular rates had to be integrated to get to pointing direction, which led to large accumulations of error, and additional noise in the I2C line from the motor led to inaccuracies. The Adafruit BNO085 replaced the MPU-6050 and provided absolute orientation outputs, removing the need for integration. Additionally, by adding pull-up resistors to the I2C line, communication with the sensor was more reliable with less noise.

During the final assembly of the project, the hardware problems continued with unexpected voltage drops from the PCB due to incorrectly sized 10V traces, snapping J2 connectors, and an unexpected electrical short on the metal casing of the motor. After designing and milling a new PCB, fixing all the J2 connectors, and adding heat shrink to the shorting motor cables, the design worked as intended.

## Conclusion

The satellite completed the task that the students and Dr. Santos sought to achieve. The satellite is suspended by a thread supported by an overhanging hanger, allowing full rotation of the satellite while in use. The satellite uses PID to maintain and change pointing direction to ±5° within 10s. The satellite is commanded wirelessly through web sockets. The user interface is easy to use for changing pointing direction and adjusting PID values. The satellite uses a motor to spin a large wheel to change its moment of inertia. All electronics are securely mounted to the satellite. All major electrical connections are handled through a milled PCB. The embedded system runs purely C and C++ using the PlatformIO framework.

There are two main opportunities for improvement. First, the initial concept used a smaller flywheel with a lower moment of inertia and a motor that could accelerate and spin significantly faster. Due to the hardware limitations of the project, it was significantly easier to make a larger flywheel than to find and buy a new motor and motor controller. The benefit of using a motor with a larger range of RPMs is that the flywheel is almost always spinning, which provides additional stability. The additional opportunity for improvement is adding additional degrees of freedom to the project. This would require a gyroscopic fixture to mount the satellite, and the satellite would require 3 reaction wheels instead of one. This would add significant complexity to the project but would be a very interesting demonstration of control systems.

If Fox and Nicholas were to continue to work on the project, additional integration of mounting systems to the satellite would be done. Additionally, the motor and motor controller would be swapped for a brushless DC motor that has a greater low and high RPM range with faster accelerations.

![](./report/bcb0dfbe45704aaf9de905c7573c22655b063e4f.png)

*Figure* *C.1:* *Finished satellite hanging from stand*

![](./report/5f1950b36e0ab51625206ded713f15a321a32d02.png)

*Figure* *C.2:* *Satellite internal electronics. Front of satellite at top of image*

## References

\[1\] “Getting Started With Seeed Studio XIAO ESP32C3 - Seeed Wiki,” wiki.seeedstudio.com. <https://wiki.seeedstudio.com/XIAO_ESP32C3_Getting_Started/> (accessed Dec. 09, 2026).

\[2\] Texas Instruments, “DRV8833 Dual H-Bridge Motor Driver datasheet (Rev. E),” DRV8833, Jan. 2011 \[Revised July 2015\]. \[Online\]. Available: <https://cdn.shopify.com/s/files/1/2386/9605/files/drv8833.pdf>

\[3\] A. Industries, “Adafruit 9-DOF Orientation IMU Fusion Breakout - BNO085 (BNO080),” www.adafruit.com. https://www.adafruit.com/product/4754 (accessed Dec. 09, 2026).
