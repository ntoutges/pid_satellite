import { sendCmdDebounced } from "./cmd";

const kPInput = document.getElementById("pid-p") as HTMLInputElement;
const kIInput = document.getElementById("pid-i") as HTMLInputElement;
const kDInput = document.getElementById("pid-d") as HTMLInputElement;
const refresh = document.getElementById("pid-reset") as HTMLButtonElement;

function init() {
    kPInput.addEventListener("change", () => {
        updateValue("p", kPInput.valueAsNumber);
    });
    kIInput.addEventListener("change", () => {
        updateValue("i", kIInput.valueAsNumber);
    });
    kDInput.addEventListener("change", () => {
        updateValue("d", kDInput.valueAsNumber);
    });
    refresh.addEventListener("click", () => {
        sendCmdDebounced("pid-rs", null, "!stop\n!start\n");
    });

    kPInput.addEventListener("blur", updateInputFromDeferred);
    kIInput.addEventListener("blur", updateInputFromDeferred);
    kDInput.addEventListener("blur", updateInputFromDeferred);
}

function updateValue(key: string, value: number) {
    sendCmdDebounced(key, value.toString(), `!req ${key} +${value}`);
}

export function setP(p: number) {
    updateInput(kPInput, p);
}
export function setI(i: number) {
    updateInput(kIInput, i);
}
export function setD(d: number) {
    updateInput(kDInput, d);
}

function updateInput(input: HTMLInputElement, value: number) {
    if (document.activeElement === input) {
        input.dataset.deferred = value.toString();
        return;
    }

    input.valueAsNumber = value;
}

function updateInputFromDeferred(e: Event) {
    const target = e.target as HTMLInputElement;

    if (!Object.hasOwn(target.dataset, "deferred")) return;

    const value = parseFloat(target.dataset.deferred!);
    delete target.dataset.deferred;

    if (isNaN(value) || !isFinite(value)) return; // Invalid value

    updateInput(target, value);
}

init();
