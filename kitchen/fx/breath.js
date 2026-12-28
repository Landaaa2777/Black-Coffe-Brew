// A breath for the page in the middle of a long job: the browser gets to paint and to answer,
// and the job goes on at once.
//
// A timer would do the same in a tab that is looked at, but in a tab that is not the browser
// holds every timer back to one a second, and a load of some hundreds of breaths never ends. A
// message to oneself is not held back.
export const breath = () => new Promise((done) => {
  const line = new MessageChannel();
  line.port1.onmessage = () => { line.port1.close(); done(); };
  line.port2.postMessage(0);
});
