// (Largely stolen from PiCOM)

var ws: WebSocket | null = null;
const url = location.host;
const autoreconnect = true;

export function ensureSocket() {
    if (ws) return;

    ws = new WebSocket(`ws://${url}`);
    _ready(false);

    ws.onopen = () => _ready(true);

    ws.onclose = () => {
        ws = null;
        _ready(false);

        if (!autoreconnect) return;

        // Attempt to autoreconnect socket
        setTimeout(() => {
            ensureSocket();
        }, 1000);
    };

    ws.onmessage = (ev) => {
        rx?.(ev.data.toString());
    };
}

let _isReady: boolean = false;
function _ready(isReady: boolean) {
    _isReady = isReady;

    // Forward
    if (ready) ready(isReady);
}

export function tx(data: string) {
    if (!ws || ws.readyState != WebSocket.OPEN) return;
    ws.send(data);
}

var rx: ((data: string) => void) | null = null;
export function setRx(fn: (data: string) => void) {
    rx = fn;
}

var ready: ((ready: boolean) => void) | null = null;
export function setReady(fn: (ready: boolean) => void) {
    ready = fn;

    // Update with current ready state
    ready(_isReady);
}
