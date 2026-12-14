// Install before page load. Identify the actual samples started by Web Audio
// using the bank's serial decode order, including both voices and effects.
export function traceClips() {
  const decoded = [], started = []
  window.started = started
  const decode = OfflineAudioContext.prototype.decodeAudioData
  OfflineAudioContext.prototype.decodeAudioData = async function (...args) {
    const buffer = await decode.apply(this, args)
    decoded.push(buffer)
    window.decoded = decoded.length
    return buffer
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (decoded.includes(this.buffer)) started.push(decoded.indexOf(this.buffer))
    return start.apply(this, args)
  }
}
