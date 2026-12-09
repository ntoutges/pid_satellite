import { sendCmdDebounced } from "./cmd";

const mainContainer = document.getElementById("main-container")!;

const fullscreenEnter = document.querySelector<HTMLElement>(
    ".toolbox-items[data-action='fullscreen-enter']",
)!;
const fullscreenExit = document.querySelector<HTMLElement>(
    ".toolbox-items[data-action='fullscreen-exit']",
)!;
const play = document.querySelector<HTMLElement>(
    ".toolbox-items[data-action='play']",
)!;
const pause = document.querySelector<HTMLElement>(
    ".toolbox-items[data-action='pause']",
)!;

function init() {
    fullscreenEnter.addEventListener("click", fullscreenToggle);
    fullscreenExit.addEventListener("click", fullscreenToggle);
    play.addEventListener("click", playToggle.bind(null, true));
    pause.addEventListener("click", playToggle.bind(null, false));
}

function fullscreenToggle() {
    // Hide button if fullscreen not available
    if (!document.body.requestFullscreen) {
        fullscreenEnter.hidden = true;
        return;
    }

    // Toggle fullscreen mode
    if (document.fullscreenElement !== null) {
        document.exitFullscreen();
        mainContainer.classList.remove("fullscreen");
    } else {
        document.body.requestFullscreen({ navigationUI: "hide" }).then(() => {
            mainContainer.classList.add("fullscreen");
        });
    }
}

function playToggle(doPlay: boolean) {
    sendCmdDebounced("run_state", `${doPlay}`, doPlay ? "!start" : "!stop");
    mainContainer.classList.toggle("paused", !doPlay);
}

init();
