// Web Audio API Focus Soundscape Synthesizer
class StudyAudioEngine {
    constructor() {
        this.ctx = null;
        this.activeNodes = {};
        this.gainNodes = {};
    }

    init() {
        if (this.ctx) return;
        // Lazily initialize context due to browser autoplay policies
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
    }

    startSound(type, volume = 0.5) {
        this.init();
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }

        // If sound is already running, stop it first
        if (this.activeNodes[type]) {
            this.stopSound(type);
        }

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
        gainNode.connect(this.ctx.destination);
        this.gainNodes[type] = gainNode;

        let sourceNode;

        if (type === 'binaural') {
            sourceNode = this.createBinauralBeats(gainNode);
        } else if (type === 'rain') {
            sourceNode = this.createRainNoise(gainNode);
        } else if (type === 'brown') {
            sourceNode = this.createNoiseBuffer('brown', gainNode);
        } else if (type === 'white') {
            sourceNode = this.createNoiseBuffer('white', gainNode);
        }

        this.activeNodes[type] = sourceNode;
    }

    stopSound(type) {
        if (!this.activeNodes[type]) return;

        if (type === 'binaural') {
            this.activeNodes[type].forEach(osc => {
                try { osc.stop(); } catch(e){}
            });
        } else {
            try { this.activeNodes[type].stop(); } catch(e){}
        }

        delete this.activeNodes[type];
        
        if (this.gainNodes[type]) {
            this.gainNodes[type].disconnect();
            delete this.gainNodes[type];
        }
    }

    setVolume(type, volume) {
        if (this.gainNodes[type]) {
            // Smoothly transition volume to avoid clicks
            this.gainNodes[type].gain.linearRampToValueAtTime(volume, this.ctx.currentTime + 0.1);
        }
    }

    // Synthesize White or Brown noise buffers
    createNoiseBuffer(noiseType, destination) {
        const bufferSize = 2 * this.ctx.sampleRate; // 2 seconds of loop
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);

        if (noiseType === 'white') {
            for (let i = 0; i < bufferSize; i++) {
                output[i] = Math.random() * 2 - 1;
            }
        } else if (noiseType === 'brown') {
            let lastOut = 0.0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                output[i] = (lastOut + (0.02 * white)) / 1.02;
                lastOut = output[i];
                output[i] *= 3.5; // Compensate for volume drop
            }
        }

        const bufferSource = this.ctx.createBufferSource();
        bufferSource.buffer = noiseBuffer;
        bufferSource.loop = true;
        bufferSource.connect(destination);
        bufferSource.start();

        return bufferSource;
    }

    // Synthesize Rain by filtering and modulating brown noise
    createRainNoise(destination) {
        const noiseSource = this.createNoiseBuffer('brown', null); // create unbound source
        
        // Lowpass filter for deep rumbling rain drops
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, this.ctx.currentTime);

        // Highpass filter to add crisp drizzle crackle
        const highpass = this.ctx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.setValueAtTime(150, this.ctx.currentTime);

        // LFO (Low Frequency Oscillator) to modulate rain volume (creates wind gusts)
        const lfo = this.ctx.createOscillator();
        lfo.frequency.setValueAtTime(0.2, this.ctx.currentTime); // 0.2 Hz cycle
        
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.setValueAtTime(0.15, this.ctx.currentTime);

        // Connect LFO modulation to rain gain node
        const rainModulator = this.ctx.createGain();
        rainModulator.gain.setValueAtTime(0.8, this.ctx.currentTime);

        lfo.connect(lfoGain);
        lfoGain.connect(rainModulator.gain); // Modulate volume dynamically
        
        // Route audio nodes: noise -> filter -> highpass -> rainModulator -> destination
        noiseSource.connect(filter);
        filter.connect(highpass);
        highpass.connect(rainModulator);
        rainModulator.connect(destination);

        lfo.start();

        // Wrap the nodes so we can stop both noise and LFO
        const rainWrapper = {
            stop: () => {
                noiseSource.stop();
                lfo.stop();
            }
        };

        return rainWrapper;
    }

    // Synthesize Binaural Focus beats (detuned oscillators mapped to separate ears)
    createBinauralBeats(destination) {
        // Base focus frequency is 140Hz.
        // Detune left ear to 140Hz, right ear to 150Hz.
        // Difference is 10Hz (Alpha focus wave)
        const leftOsc = this.ctx.createOscillator();
        leftOsc.type = 'sine';
        leftOsc.frequency.setValueAtTime(140, this.ctx.currentTime);

        const rightOsc = this.ctx.createOscillator();
        rightOsc.type = 'sine';
        rightOsc.frequency.setValueAtTime(150, this.ctx.currentTime);

        // Create stereo panners
        const leftPanner = this.ctx.createStereoPanner();
        leftPanner.pan.setValueAtTime(-1, this.ctx.currentTime); // Hard left

        const rightPanner = this.ctx.createStereoPanner();
        rightPanner.pan.setValueAtTime(1, this.ctx.currentTime); // Hard right

        // Route: Osc -> Panner -> Destination
        leftOsc.connect(leftPanner);
        rightOsc.connect(rightPanner);

        leftPanner.connect(destination);
        rightPanner.connect(destination);

        leftOsc.start();
        rightOsc.start();

        // Return array of nodes so both can be stopped
        return [leftOsc, rightOsc];
    }
}

// Global single instance export
const audioEngine = new StudyAudioEngine();
window.audioEngine = audioEngine;
