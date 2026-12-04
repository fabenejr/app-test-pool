import { Buffer } from 'node:buffer'

export function send(socket, message) {
  socket.write(JSON.stringify(message) + '\n')
}

// Control messages contain only short identifiers, status and a loopback URL.
export async function* messages(socket) {
  let pending = ''
  socket.setEncoding('utf8')
  for await (const chunk of socket) {
    pending += chunk
    if (Buffer.byteLength(pending) > 8192) throw new Error('Control message too large')
    let end
    while ((end = pending.indexOf('\n')) >= 0) {
      const line = pending.slice(0, end)
      pending = pending.slice(end + 1)
      yield JSON.parse(line)
    }
  }
}

export async function receive(stream) {
  const { value, done } = await stream.next()
  if (done) throw new Error('Pool connection closed')
  if (value.error) throw new Error(value.error)
  return value
}
