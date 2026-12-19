// Portable, authenticated snapshots of the Family Hub Docker data volume.
import { spawnSync } from 'node:child_process'
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

function docker(args, input) {
  const result = spawnSync('docker', args, { input, maxBuffer: 512 * 1024 * 1024, stdio: ['pipe', 'pipe', 'inherit'] })
  if (result.error) throw result.error
  if (result.status !== 0) throw Error('Docker ' + args[0] + ' failed')
  return result.stdout
}

const [action, archive, keyFile, target, image = 'the-burrow-burrow'] = process.argv.slice(2)
if (!archive || !keyFile || !target || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/.test(target)) {
  throw Error('Use backup ARCHIVE KEY CONTAINER or restore ARCHIVE KEY EMPTY_VOLUME [IMAGE]')
}
const options = { flag: 'wx', mode: 0o600 }
const header = Buffer.from('FH01')
if (action === 'backup') {
  if (existsSync(archive) || existsSync(keyFile)) throw Error('Choose two new file paths')
  const id = docker(['inspect', '--format', '{{.Image}}', target]).toString().trim()
  docker(['exec', target, 'sh', '-ec', 'cd /app/var; test -s burrow.sqlite; test -s household.sqlite; test -s .household-key; command -v tar'])
  let data
  docker(['stop', '-t', '30', target])
  try {
    data = docker(['run', '--rm', '--network', 'none', '--volumes-from', target + ':ro', '--entrypoint', 'tar', id, '-czf', '-', '-C', '/app/var', '.'])
  } finally {
    docker(['start', target])
  }
  const key = randomBytes(32)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(data), cipher.final()])
  writeFileSync(keyFile, key.toString('hex'), options)
  writeFileSync(archive, Buffer.concat([header, iv, cipher.getAuthTag(), encrypted]), options)
} else if (action === 'restore') {
  const data = readFileSync(archive)
  if (!data.subarray(0, 4).equals(header)) throw Error('Unknown backup format')
  const key = Buffer.from(readFileSync(keyFile, 'utf8').trim(), 'hex')
  const cipher = createDecipheriv('aes-256-gcm', key, data.subarray(4, 16))
  cipher.setAuthTag(data.subarray(16, 32))
  const plain = Buffer.concat([cipher.update(data.subarray(32)), cipher.final()])
  docker(['run', '--rm', '-i', '--network', 'none', '-v', target + ':/app/var', '--entrypoint', 'sh', image, '-ec',
    'cd /app/var; test -z "$(ls -A)" || { echo "Volume is not empty" >&2; exit 1; }; tar -xzf -; test -s burrow.sqlite; test -s household.sqlite; test -s .household-key'], plain)
} else throw Error('Expected backup or restore')
console.log(action + ' complete')
