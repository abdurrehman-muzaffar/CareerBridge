// Buffer about 100ms at a time. The output stays silent to avoid feedback.
class Microphone extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(1536);
    this.at = 0;
  }
  process(inputs) {
    const data = inputs[0]?.[0];
    if (data)
      for (const value of data) {
        this.block[this.at++] = value;
        if (this.at === this.block.length) {
          this.port.postMessage(this.block);
          this.at = 0;
        }
      }
    return true;
  }
}
registerProcessor("microphone", Microphone);
