const { JSDOM } = require('jsdom');
const dom = new JSDOM(`<!DOCTYPE html>
<html>
    <div id="score">0</div>
    <div id="lives">3</div>
    <div id="inv-sword"></div>
    <div id="inv-wand"></div>
    <div id="inv-gun"></div>
    <div id="ready-sign"></div>
    <canvas id="gameCanvas" width="600" height="600"></canvas>
</html>`, { runScripts: "dangerously" });

// Mock Canvas 2D context
const canvas = dom.window.document.getElementById('gameCanvas');
canvas.getContext = () => ({
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    arc: () => {},
    fill: () => {},
    stroke: () => {},
    moveTo: () => {},
    lineTo: () => {},
    fillText: () => {}
});

// Mock requestAnimationFrame
dom.window.requestAnimationFrame = (cb) => setTimeout(cb, 16);

// Mock AudioContext
dom.window.AudioContext = class {
    constructor() { this.state = 'suspended'; }
    resume() { this.state = 'running'; }
    createOscillator() { return { connect: () => {}, start: () => {}, stop: () => {}, frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, type: '' }; }
    createGain() { return { connect: () => {}, gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {} } }; }
};

const fs = require('fs');
const jsCode = fs.readFileSync('test.js', 'utf8');

try {
    dom.window.eval(jsCode);
    console.log("Script evaluated successfully.");
    
    // Simulate space press
    const event = new dom.window.KeyboardEvent('keydown', { code: 'Space', key: ' ' });
    dom.window.dispatchEvent(event);
    
    console.log("Space pressed. Game state:", dom.window.gameState);
    
    // Wait for loop
    setTimeout(() => {
        console.log("Loop ran. Player pos:", dom.window.player.x, dom.window.player.y);
    }, 50);
} catch (e) {
    console.error("Execution error:", e);
}
