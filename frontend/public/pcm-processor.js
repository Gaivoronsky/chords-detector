class PcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._bufferSize = 0;
    // 2 seconds at 44100Hz = 88200 samples
    this._targetSamples = 44100 * 2;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0 || !input[0]) return true;

    const channelData = input[0]; // mono Float32Array, 128 samples per call

    // Convert Float32 [-1, 1] to Int16 [-32768, 32767]
    const int16 = new Int16Array(channelData.length);
    for (let i = 0; i < channelData.length; i++) {
      const s = Math.max(-1, Math.min(1, channelData[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }

    this._buffer.push(int16);
    this._bufferSize += int16.length;

    if (this._bufferSize >= this._targetSamples) {
      // Merge all buffered chunks into a single Int16Array
      const merged = new Int16Array(this._bufferSize);
      let offset = 0;
      for (const chunk of this._buffer) {
        merged.set(chunk, offset);
        offset += chunk.length;
      }

      // Transfer ownership to main thread (zero-copy)
      this.port.postMessage(merged.buffer, [merged.buffer]);

      this._buffer = [];
      this._bufferSize = 0;
    }

    return true;
  }
}

registerProcessor('pcm-processor', PcmProcessor);
