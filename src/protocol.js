import { Buffer } from 'node:buffer'

export function send(socket, message) {
  socket.write(JSON.stringify(message) + '\n')
}

const maxMessageBytes = 8192

// Control messages contain only short identifiers, status and a loopback URL.
// The limit applies to each message, not to everything a chunk carries.
export async function* messages(socket) {
  let pending = ''
  socket.setEncoding('utf8')
  for await (const chunk of socket) {
    pending += chunk
    let end
    while ((end = pending.indexOf('\n')) >= 0) {
      const line = pending.slice(0, end)
      pending = pending.slice(end + 1)
      if (Buffer.byteLength(line) > maxMessageBytes) throw new Error('Control message too large')
      yield JSON.parse(line)
    }
    if (Buffer.byteLength(pending) > maxMessageBytes) throw new Error('Control message too large')
  }
}

export async function receive(stream) {
  const { value, done } = await stream.next()
  if (done) throw new Error('Pool connection closed')
  if (value.error) throw new Error(value.error)
  return value
}
