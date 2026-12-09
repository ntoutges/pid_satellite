import { tx } from "./socket";

// Handle Phone-Satellite Connection

const debounceMap = new Map<
    string,
    {
        lastKey: string | null;
        cmd: string | null;
        timeout: ReturnType<typeof setTimeout> | null;
    }
>();
const cmdTimeout = 100; // Min period of 100ms between commands

/**
 * Send command with debounce
 * @param id    Id to debounce by
 * @param key   Key that must change to actually send. Set to `null` to ignore
 * @param cmd   The raw command to send
 */
export function sendCmdDebounced(id: string, key: string | null, cmd: string) {
    if (debounceMap.has(id)) {
        const entry = debounceMap.get(id)!;

        if (entry.lastKey !== null && entry.lastKey === key) return; // No change; Ignore!
        if (entry.timeout !== null) {
            // Timeout running; Queue to run after
            entry.cmd = cmd;
            entry.lastKey = key;
            return;
        }
    }

    // Setup timeout
    const timeout = setTimeout(() => {
        const entry = debounceMap.get(id)!;
        const cmd = entry.cmd;

        // Run queued command
        if (cmd !== null) {
            entry.cmd = null;
            sendCmd(cmd);
        }

        entry.timeout = null; // Mark timeout as complete
    }, cmdTimeout);

    // Create debounce entry before running
    debounceMap.set(id, {
        cmd: null,
        lastKey: key,
        timeout: timeout,
    });

    // Actually send comand
    sendCmd(cmd);
}

function sendCmd(cmd: string) {
    tx(`${cmd}\n`);
}
