interface GraphOptions {
    /** Amount of historical data to retain, in milliseconds. */
    period?: number;

    grid?: {
        /** Horizontal grid spacing, in milliseconds. */
        x?: number;

        /** Vertical grid spacing, in value units, or automatic. */
        y?: number | "auto";
    };

    title?: string;

    /** Y-axis limits: automatic, fixed, or persistent automatic bounds. */
    ylim?: [number, number] | "hold";
}

interface GraphPoint {
    time: number;
    value: number;
}

export class Graph {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;

    private data: GraphPoint[] = [];

    private period: number;
    private grid: {
        x?: number;
        y: number | "auto";
    };

    private title: string;

    private frame: number | null = null;
    private running = true;

    private ylim: [number, number] | "hold" | undefined;

    // Persistent extrema for "hold" mode.
    private heldMin = Infinity;
    private heldMax = -Infinity;

    // Colors matching the provided CSS
    private readonly colors = {
        background: "#252830",
        grid: "#393d47",
        text: "#aeb5c3",
        graph: "#55aaff",
    };

    constructor(parent: HTMLElement, options: GraphOptions = {}) {
        this.period = options.period ?? 1000;
        this.grid = {
            x: options.grid?.x,
            y: options.grid?.y ?? "auto",
        };
        this.title = options.title ?? "";
        this.ylim = options.ylim;

        this.canvas = document.createElement("canvas");
        this.ctx = this.canvas.getContext("2d")!;

        this.canvas.style.cssText = `
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            display: block;
            pointer-events: none;
        `;

        // Ensure the canvas is positioned correctly.
        if (getComputedStyle(parent).position === "static") {
            parent.style.position = "relative";
        }

        parent.appendChild(this.canvas);

        this.resize();

        window.addEventListener("resize", this.resize);
        const observer = new ResizeObserver(this.resize);
        observer.observe(parent);

        this.renderLoop();
    }

    /** Add a sample at the current time. */
    push(value: number): void {
        const time = performance.now();

        this.data.push({ time, value });

        if (this.ylim === "hold") {
            this.heldMin = Math.min(this.heldMin, value);
            this.heldMax = Math.max(this.heldMax, value);
        }

        this.prune(time);
    }

    /** Remove samples outside the retention period. */
    private prune(now: number): void {
        const cutoff = now - this.period;

        // Remove expired samples.
        let i = 0;

        while (i < this.data.length && this.data[i].time < cutoff) {
            i++;
        }

        if (i > 1) {
            this.data.splice(0, i - 1);
        }
    }

    /** Resize canvas to match its displayed dimensions. */
    private resize = (): void => {
        const rect = this.canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;

        this.canvas.width = Math.round(rect.width * dpr);
        this.canvas.height = Math.round(rect.height * dpr);

        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    /** Main animation loop. */
    private renderLoop = (): void => {
        if (!this.running) return;

        this.render();

        this.frame = requestAnimationFrame(this.renderLoop);
    };

    /** Render the current graph. */
    private render(): void {
        const ctx = this.ctx;

        const width = this.canvas.clientWidth;
        const height = this.canvas.clientHeight;

        if (!width || !height) return;

        const now = performance.now();
        const start = now - this.period;

        this.prune(now);

        // Clear canvas.
        ctx.clearRect(0, 0, width, height);

        // Background.
        ctx.fillStyle = this.colors.background;
        ctx.fillRect(0, 0, width, height);

        // Plot margins.
        const margin = {
            top: this.title ? 32 : 12,
            right: 12,
            bottom: 22,
            left: 52,
        };

        const plot = {
            x: margin.left,
            y: margin.top,
            width: width - margin.left - margin.right,
            height: height - margin.top - margin.bottom,
        };

        if (plot.width <= 0 || plot.height <= 0) return;

        // Determine Y-axis range.
        let min = 0;
        let max = 1;

        if (Array.isArray(this.ylim)) {
            // Fixed bounds.
            [min, max] = this.ylim;
        } else if (this.ylim === "hold") {
            // Persistent historical bounds.
            if (this.heldMin !== Infinity) {
                min = this.heldMin;
                max = this.heldMax;
            }
        } else if (this.data.length) {
            // Automatically scale to visible data.
            min = Math.min(...this.data.map((p) => p.value));
            max = Math.max(...this.data.map((p) => p.value));
        }

        // Add padding unless bounds are explicitly fixed.
        if (!Array.isArray(this.ylim)) {
            if (min === max) {
                const padding = Math.max(Math.abs(min) * 0.1, 1);
                min -= padding;
                max += padding;
            } else {
                const padding = (max - min) * 0.1;
                min -= padding;
                max += padding;
            }
        }

        // Grid spacing.
        let yStep: number;

        if (typeof this.grid.y === "number") {
            yStep = this.grid.y;
        } else {
            const ideal = (max - min) / (plot.height / 50);

            yStep = Math.pow(10, Math.round(Math.log10(ideal) * 2) / 2);
        }

        // Avoid invalid grid configurations.
        if (!Number.isFinite(yStep) || yStep <= 0) {
            yStep = 1;
        }

        // Coordinate conversion.
        const x = (time: number) =>
            plot.x + ((time - start) / this.period) * plot.width;

        const y = (value: number) =>
            plot.y + ((max - value) / (max - min)) * plot.height;

        // Clip drawing to plot area.
        ctx.save();

        ctx.beginPath();
        ctx.rect(plot.x, plot.y, plot.width, plot.height);
        ctx.clip();

        // Horizontal grid lines.
        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 1;
        ctx.setLineDash([]);

        const firstY = Math.ceil(min / yStep) * yStep;

        ctx.beginPath();

        for (let value = firstY; value <= max; value += yStep) {
            const py = y(value);

            ctx.moveTo(plot.x, py);
            ctx.lineTo(plot.x + plot.width, py);
        }

        // Vertical grid lines.
        if (this.grid.x && this.grid.x > 0) {
            const firstX = Math.ceil(start / this.grid.x) * this.grid.x;

            for (let time = firstX; time <= now; time += this.grid.x) {
                const px = x(time);

                ctx.moveTo(px, plot.y);
                ctx.lineTo(px, plot.y + plot.height);
            }
        }

        ctx.stroke();

        // Graph line.
        if (this.data.length > 0) {
            ctx.beginPath();

            this.data.forEach((point, i) => {
                const px = x(point.time);
                const py = y(point.value);

                if (i === 0) {
                    ctx.moveTo(px, py);
                } else {
                    ctx.lineTo(px, py);
                }

                // Sample-and-hold
                if (i === this.data.length - 1) {
                    ctx.lineTo(this.canvas.width, py);
                }
            });

            ctx.strokeStyle = this.colors.graph;
            ctx.lineWidth = 2;
            ctx.lineJoin = "round";
            ctx.lineCap = "round";
            ctx.stroke();
        }

        ctx.restore();

        // Y-axis labels.
        ctx.fillStyle = this.colors.text;
        ctx.font = "11px sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";

        for (let value = firstY; value <= max; value += yStep) {
            const py = y(value);

            ctx.fillText(value.toFixed(1), plot.x - 8, py);
        }

        // X-axis labels.
        ctx.textAlign = "center";
        ctx.textBaseline = "top";

        if (this.grid.x && this.grid.x > 0) {
            const firstX = Math.ceil(start / this.grid.x) * this.grid.x;

            for (let time = firstX; time <= now; time += this.grid.x) {
                const px = x(time);

                if (px >= plot.x && px <= plot.x + plot.width) {
                    ctx.fillText(
                        `${Math.round((time - now) / 1000)}s`,
                        px,
                        plot.y + plot.height + 6,
                    );
                }
            }
        }

        // Title.
        if (this.title) {
            ctx.fillStyle = "#eee";
            ctx.font = "bold 13px sans-serif";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";

            ctx.fillText(this.title, margin.left, 16);
        }
    }

    /** Stop rendering and release resources. */
    destroy(): void {
        this.running = false;

        if (this.frame !== null) {
            cancelAnimationFrame(this.frame);
        }

        window.removeEventListener("resize", this.resize);
        this.canvas.remove();
        this.data = [];
    }
}
