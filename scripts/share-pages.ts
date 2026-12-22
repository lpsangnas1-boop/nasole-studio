// Emit /shoe/<slug>/ pages with their own title, description and preview image. Each is a copy of
// the showroom that moves to the matching #shoe address before anything else runs.
import type { Connect, Plugin } from 'vite'
import { products, type Product } from '../src/data/products.ts'

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function replaceOnce(html: string, pattern: RegExp, to: (...groups: string[]) => string) {
  const found = html.match(new RegExp(pattern, 'g'))?.length ?? 0
  if (found !== 1) throw Error(`Expected one ${pattern} in index.html, found ${found}`)
  return html.replace(pattern, (_, ...groups) => to(...groups))
}
const meta = (html: string, key: string, value: string) =>
  replaceOnce(
    html,
    new RegExp(`(<meta\\s+(?:property|name)="${key}"\\s+content=")[^"]*(")`),
    (start, end) => start + escape(value) + end,
  )

/** Social networks need absolute addresses, so previews need the public origin of the site. */
export function sharePage(html: string, site: string, p?: Product) {
  const path = p ? `/shoe/${p.slug}/` : '/'
  const image = `${site}/assets/share/${p?.slug ?? 'showroom'}.jpg`
  html = meta(meta(html, 'og:image', image), 'twitter:image', image)
  if (p) {
    const title = `${p.name} — ${p.category}`
    for (const key of ['og:title', 'twitter:title', 'og:image:alt']) html = meta(html, key, title)
    for (const key of ['description', 'og:description', 'twitter:description'])
      html = meta(html, key, p.description)
    html = meta(html, 'og:type', 'product')
    html = replaceOnce(html, /<title>[^<]*<\/title>/, () => `<title>${escape(title)} | NASOLE®</title>`)
    const data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: p.name,
      category: p.category,
      description: p.description,
      image,
      offers: { '@type': 'Offer', priceCurrency: p.currency, price: p.price.toFixed(2) },
    }
    html = replaceOnce(
      html,
      /(<script type="application\/ld\+json">)[\s\S]*?(<\/script>)/,
      (start, end) => start + JSON.stringify(data).replace(/</g, '\\u003c') + end,
    )
    const route = `<script>
      history.replaceState(
        null,
        '',
        '/' + location.search + '#shoe/${p.slug}' + location.hash.replace(/^#(b=[0-9a-f]{54})$|^.*$/, (_, b) => (b ? '?' + b : '')),
      )
    </script>`
    html = replaceOnce(html, /(<meta charset="UTF-8"\s*\/?>)/i, (tag) => tag + '\n    ' + route)
  }
  if (site)
    html = replaceOnce(
      html,
      /(<link rel="icon")/,
      (tag) =>
        `<link rel="canonical" href="${site}${path}" />\n    <meta property="og:url" content="${site}${path}" />\n    ${tag}`,
    )
  return html
}

/** Quick Look expects this type, which Vite's own servers do not know. */
const usdzType: Connect.NextHandleFunction = (req, res, next) => {
  if (/\.usdz(?:\?|$)/.test(req.url ?? '')) {
    const set = res.setHeader.bind(res)
    const write = res.writeHead.bind(res) as (...args: unknown[]) => typeof res
    set('Content-Type', 'model/vnd.usdz+zip')
    res.writeHead = ((status: number, headers: Record<string, unknown> = {}) =>
      write(status, { ...headers, 'Content-Type': 'model/vnd.usdz+zip' })) as typeof res.writeHead
  }
  next()
}

export function sharePages(address = ''): Plugin {
  const site = address && new URL(/^https?:/.test(address) ? address : 'https://' + address).origin
  return {
    name: 'nasole-share-pages',
    enforce: 'post',
    configureServer: (server) => void server.middlewares.use(usdzType),
    configurePreviewServer: (server) => void server.middlewares.use(usdzType),
    // The dev server answers unknown paths with index.html.
    transformIndexHtml: {
      order: 'post',
      handler(html, { server, originalUrl }) {
        if (!server) return
        const slug = originalUrl?.match(/^\/shoe\/([a-z0-9-]+)\/?(?:[?#]|$)/)?.[1]
        return sharePage(
          html,
          site,
          products.find((p) => p.slug === slug),
        )
      },
    },
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset') throw Error('index.html is missing from the build')
      const html = String(page.source)
      for (const p of products)
        this.emitFile({
          type: 'asset',
          fileName: `shoe/${p.slug}/index.html`,
          source: sharePage(html, site, p),
        })
      page.source = sharePage(html, site)
      if (!site) this.warn('SITE_URL is not set, so link previews will have no image on most networks.')
    },
  }
}
