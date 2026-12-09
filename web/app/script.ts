import "./toolbox.js";
import * as pid from "./pid.js";
import { ensureSocket, setReady, setRx, tx } from "./socket.js";
import { sendCmdDebounced } from "./cmd.js";
import { Graph } from "./graph.js";

const rotContainer = document.getElementById("rotation-container")!;
const rotationBorder = document.getElementById("rotation-border")!;
const desiredRotEl = document.getElementById("rotation-handle")!;
const shadowRotEl = document.getElementById("rotation-handle-shadow")!;
const actualRotEl = document.getElementById("rotation-arrow")!;

const errGraph = new Graph(document.getElementById("err-graph")!, {
    period: 10000,
    grid: {
        x: 1000,
        y: "auto",
    },
    title: "Error",
    ylim: "hold",
});
const outGraph = new Graph(document.getElementById("out-graph")!, {
    period: 10000,
    grid: {
        x: 1000,
        y: "auto",
    },
    title: "PID Output",
    ylim: "hold",
});
const rotGraph = new Graph(document.getElementById("rot-graph")!, {
    period: 10000,
    grid: {
        x: 1000,
        y: "auto",
    },
    title: "Rotation",
    ylim: [-180, 180],
});

// +---------+
// | Connect |
// +---------+

// Accumulate until new line
let workingLine = "";
function rx(data: string) {
    workingLine = workingLine + data;

    let newlineIndex;
    while ((newlineIndex = workingLine.indexOf("\n")) != -1) {
        processLine(workingLine.substring(0, newlineIndex));
        workingLine = workingLine.substring(newlineIndex + 1);
    }
}

function ready(ready: boolean) {
    rotContainer.classList.toggle("loading", !ready);

    if (ready) {
        sendCmdDebounced("initial", null, "!res p\n!res i\n!res d\n!req lpt 7");
    }
}

ensureSocket();
setRx(rx);
setReady(ready);

// +------------------+
// | Rotation Control |
// +------------------+

let rotating = false;
rotContainer.addEventListener("pointerdown", (e) => {
    rotating = true;
    rotContainer.setPointerCapture(e.pointerId);
    updateRotationTowards(e.clientX, e.clientY);
    desiredRotEl.classList.add("dragging");
});

rotContainer.addEventListener("pointermove", (e) => {
    if (!rotating) return;
    updateRotationTowards(e.clientX, e.clientY);
});

rotContainer.addEventListener("pointerup", (e) => {
    desiredRotEl.classList.remove("dragging");
    rotating = false;
});

function updateRotationTowards(x: number, y: number) {
    const containerBbox = rotContainer.getBoundingClientRect();
    const midX = containerBbox.x + containerBbox.width / 2;
    const midY = containerBbox.y + containerBbox.height / 2;

    const dx = x - midX;
    const dy = y - midY;

    let rot = (Math.atan2(dy, dx) * 180) / Math.PI; // Get rotation in degrees

    // Apply snapping iff within rotation radius
    const thresholdRadius = rotationBorder.getBoundingClientRect().width / 2;

    // Snap to nearest 45 degrees iff within radius
    if (!isNaN(thresholdRadius) && isFinite(thresholdRadius)) {
        const radius = Math.sqrt(dx * dx + dy * dy);

        if (radius < thresholdRadius) {
            rot = Math.round(rot / 45) * 45;
        }
    }

    // Visualize desired rotation
    setRotation(desiredRotEl, rot);

    // Send desired rotation
    const rotStr = rot.toFixed(0);
    sendCmdDebounced("rot", rotStr, `!req rot +${rotStr}`);
}

function setRotation(el: HTMLElement, deg: number) {
    let lastRot = parseFloat(el.dataset.lastRot ?? "0");
    if (isNaN(lastRot) || !isFinite(lastRot)) lastRot = 0; // Failsafe

    // Get minimum delta between previous and current rotation
    let delta = (deg - lastRot) % 360;
    if (Math.abs(delta) > 180) delta -= 360 * Math.sign(delta);

    const newRot = lastRot + delta;

    el.style.rotate = `${newRot}deg`;
    el.dataset.lastRot = newRot.toString();
}

// +------------------------+
// | Process Received Lines |
// +------------------------+

function processLine(line: string) {
    // Extract rval data
    let [cmd, key, valueStr] = line.split(" ");

    if (cmd !== "!set" || key === undefined || valueStr === undefined) return; // Ignore non-set/improper commands

    // Account for keys in quotes
    if (key.startsWith('"') && key.startsWith('"'))
        key = key.substring(1, key.length - 1);

    // Assume `value` is a number; Extract value
    const value = parseFloat(
        valueStr.startsWith("+") ? valueStr.substring(1) : valueStr,
    );

    // Run action based on updated key
    switch (key) {
        // Update desired rotation shadow
        case "rot":
            setRotation(shadowRotEl, value);
            break;

        // Update current rotation visualization
        case "crot":
            setRotation(actualRotEl, value);
            rotGraph.push((((value % 360) + 360) % 360) - 180); // Normalize to [-180, 180]
            break;

        // System outputs
        case "err":
            errGraph.push(value);
            break;

        case "out":
            outGraph.push(value);
            break;

        // P/I/D coefficients
        case "p":
            pid.setP(value);
            break;
        case "i":
            pid.setI(value);
            break;
        case "d":
            pid.setD(value);
            break;
    }
}
