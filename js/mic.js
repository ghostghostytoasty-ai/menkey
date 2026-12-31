// Takes your microphone in pieces of 40 ms (always 48000 steps per second) for the voice chat. It gives out silence, so you never hear yourself
registerProcessor("mic",class extends AudioWorkletProcessor{
  constructor(){super();this.b=new Float32Array(1920);this.n=0;this.k=0;this.v=0;this.s=sampleRate/48000}
  process(I){const c=I[0]&&I[0][0];if(c)for(let i=0;i<c.length;i++){const v=c[i];while(this.k<1){this.b[this.n]=this.v+(v-this.v)*this.k;this.k+=this.s;if(++this.n===1920){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(1920);this.n=0}}this.k-=1;this.v=v}return true}
});
