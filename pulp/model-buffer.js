// Standalone studies embed Uint8Arrays. The hosted build shares immutable
// model files across page loads and across instances of the same survivor.
const cache = new Map()
export function modelBuffer(source) {
  if (typeof source !== 'string') return source.buffer
  if (!cache.has(source)) cache.set(source, fetch(source).then(response => {
    if (!response.ok) throw new Error('Could not load ' + source)
    if (source.endsWith('.gz') && response.headers.get('content-encoding') !== 'gzip') {
      return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    }
    return response.arrayBuffer()
  }))
  return cache.get(source)
}
