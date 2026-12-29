import { put, del } from '@vercel/blob'

const [operation, pathname, contentType] = process.argv.slice(2)

if (operation === 'upload') {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  const result = await put(pathname, Buffer.concat(chunks), {
    access: 'public',
    contentType,
    addRandomSuffix: false,
  })
  process.stdout.write(result.url)
} else if (operation === 'delete') {
  await del(pathname)
} else {
  throw new Error('Unknown storage operation')
}
