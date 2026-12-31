// Listens to the game's own sound for the film (never the microphone). 1024 steps left, then 1024 steps right
registerProcessor("tap",class extends AudioWorkletProcessor{
  constructor(){super();this.on=0;this.n=0;this.b=new Float32Array(2048);this.port.onmessage=e=>{this.on=e.data;this.n=0}}
  c(v){v*=.8;return v/(1+Math.max(0,Math.abs(v)-.7)*.8)}                              // a bit quieter, and very loud parts bend instead of breaking
  process(I){if(!this.on)return true;const c=I[0],L=c&&c[0],R=c&&(c[1]||c[0]),k=L?L.length:128;for(let i=0;i<k;i++){this.b[this.n]=L?this.c(L[i]):0;this.b[1024+this.n]=R?this.c(R[i]):0;if(++this.n===1024){this.port.postMessage(this.b,[this.b.buffer]);this.b=new Float32Array(2048);this.n=0}}return true}
});
