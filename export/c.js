const fs = require("fs");

const buildDir = "./build";
const inFile = "index.html";
const outFile = "app_html.h";

// Read file as input
const input = fs.readFileSync(`${buildDir}/${inFile}`, "utf8");

// Transform file to `c` standard
const escapedInput = input.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
const output = `#ifndef _APP_HTML
#define _APP_HTML

const char app_html[] = R"rawliteral(${escapedInput})rawliteral";

#endif`;

fs.writeFileSync(`${buildDir}/${outFile}`, output, "utf8");
