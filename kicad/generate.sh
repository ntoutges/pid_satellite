#!/usr/bin/bash

# Make output file iff required
if ! [ -d output ]; then
    mkdir output
fi

pcb2gcode
