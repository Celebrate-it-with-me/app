/**
 * AST → vnodes. No v-html, no template compiler: every node goes through `h()` after being
 * checked against the closed lists in policy.js and blocks.js.
 *
 * Node shapes (produced by the server from the package HTML):
 *   { t:'el',   tag, attrs?, children? }       attrs values: string | { t:'var', path, filter? }
 *   { t:'text', v }
 *   { t:'q',    name, props?, attrs?, children? }   name: 'rsvp', 'names', … (a 'q-' prefix is tolerated)
 *   { t:'var',  path, filter? }
 *   { t:'if',   path, filter?, children }       draws children only when the variable is not empty
 * Attribute values: string | { tpl:[text|var…] } | { asset } | { assets:[{path,w}] } | { t:'var', path, filter }
 */
import { Fragment, cloneVNode, h } from 'vue'
import { BLOCKS } from './blocks'
import { ENTRANCE_SINGLE_ROLES, LIMITS, TAGS, VAR_ATTRS, VOID_TAGS, astBytes, cleanAttr, packageAsset } from './policy'
import { resolveVar } from './variables'
import PackageCarousel from './PackageCarousel'

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)

/** @param {{ ctx:object, base:string, warnings?:string[] }} env */
export function renderAst(root, env) {
  // entrance: how many open ancestors carry `data-entrance`, whether one was kept, and the single-use roles already taken.
  const state = { nodes: 0, stop: false, links: 0, entrance: { open: 0, seen: false, roles: new Set() } }
  const warnings = env.warnings ?? []
  if (astBytes(root) > LIMITS.astBytes) {
    warnings.push(`AST larger than ${LIMITS.astBytes} bytes: section ignored`)
    return null
  }
  const warn = msg => {
    warnings.push(msg)
    if (import.meta.env?.DEV && !import.meta.env?.VITEST) console.warn(`[invitation package] ${msg}`)
  }

  /** Resolves an attribute value to a string (or undefined). Asset forms are resolved against the package base. */
  function attrValue(raw, assetsOnly = false) {
    if (!isObject(raw)) return raw
    if (!assetsOnly && raw.t === 'var' && typeof raw.path === 'string') return resolveVar(raw.path, raw.filter, env.ctx, warn)
    if (!assetsOnly && Array.isArray(raw.tpl)) {
      return raw.tpl
        .slice(0, 40)
        .map(part => (part?.t === 'var' && typeof part.path === 'string' ? resolveVar(part.path, part.filter, env.ctx, warn) : part?.t === 'text' ? String(part.v ?? '') : ''))
        .join('')
    }
    if (typeof raw.asset === 'string') return raw.asset
    if (Array.isArray(raw.assets)) {
      return raw.assets
        .slice(0, 6)
        .map(item => (typeof item?.path === 'string' && /^\d{2,4}$/.test(String(item.w)) && packageAsset(item.path, '/') ? `${item.path.trim()} ${item.w}w` : null))
        .filter(Boolean)
        .join(', ')
    }
    return undefined
  }


  function children(list, depth) {
    if (!Array.isArray(list)) return []
    const out = []
    for (const child of list) {
      if (state.stop) break
      const node = walk(child, depth + 1)
      if (node !== null && node !== undefined) out.push(node)
    }
    return out
  }

  function walk(node, depth) {
    if (!isObject(node)) return null
    if (depth > LIMITS.depth) {
      warn(`depth limit (${LIMITS.depth}) exceeded: subtree ignored`)
      return null
    }
    if (++state.nodes > LIMITS.nodes) {
      if (!state.stop) warn(`node limit (${LIMITS.nodes}) exceeded: the rest is ignored`)
      state.stop = true
      return null
    }

    switch (node.t) {
      case 'text':
        return typeof node.v === 'string' ? node.v.slice(0, LIMITS.text) : null
      case 'var':
        return typeof node.path === 'string' ? resolveVar(node.path, node.filter, env.ctx, warn) : null
      case 'q': {
        const name = typeof node.name === 'string' ? node.name.replace(/^q-/, '') : ''
        if (state.links > 0) {
          // A link around a system block would hijack its clicks (W6-03): the block is not drawn.
          warn(`block "${name.slice(0, 40)}" inside <a>: ignored`)
          return null
        }
        const block = Object.hasOwn(BLOCKS, name) ? BLOCKS[name] : null
        if (!block) {
          warn(`unknown block "${String(node.name).slice(0, 40)}": ignored`)
          return null
        }
        const props = {}
        const given = isObject(node.props) ? node.props : {}
        for (const [key, validate] of Object.entries(block.props)) {
          if (Object.hasOwn(given, key)) {
            const value = validate(attrValue(given[key]))
            if (value !== undefined) props[key] = value
          }
        }
        for (const key of Object.keys(given)) {
          if (!(key in block.props)) warn(`prop "${key}" is not allowed on q-${name}: dropped`)
        }
        const kids = () => {
          const list = children(node.children, depth)
          return list.length ? list : undefined
        }
        const vnode = block.render(props, env, kids)
        if (!vnode) return null
        const attrs = cleanAttrs('div', node.attrs)
        // A system block is never staged by an entrance: the markers belong to the package's own elements.
        for (const marker of ['data-entrance', 'data-entrance-role']) {
          if (marker in attrs) warn(`${marker} on block "${name.slice(0, 40)}": dropped`)
          delete attrs[marker]
        }
        return Object.keys(attrs).length ? cloneVNode(vnode, attrs) : vnode
      }
      case 'fragment': {
        const list = children(node.children, depth)
        return list.length ? h(Fragment, null, list) : null
      }
      case 'if': {
        // Declarative condition: draw the children only when the variable is not empty. No logic beyond that.
        const value = typeof node.path === 'string' ? resolveVar(node.path, node.filter, env.ctx, warn) : ''
        if (value === '') return null
        const list = children(node.children, depth)
        return list.length ? h(Fragment, null, list) : null
      }
      case 'el':
        return element(node, depth)
      default:
        warn(`unknown node type "${String(node.t).slice(0, 20)}": ignored`)
        return null
    }
  }

  /** Attribute map of an element or block wrapper: every entry goes through the closed policy. */
  function cleanAttrs(tag, rawAttrs) {
    const props = {}
    const raw = isObject(rawAttrs) ? rawAttrs : {}
    for (const [name, value] of Object.entries(raw)) {
      const lower = name.toLowerCase()
      // href/src/srcset never take variables; src and srcset may name a package asset ({ asset } / { assets }).
      const resolved = isObject(value)
        ? ['src', 'srcset'].includes(lower)
          ? attrValue(value, true)
          : VAR_ATTRS.has(lower)
            ? attrValue(value)
            : undefined
        : value
      const clean = cleanAttr(tag, lower, resolved, env.base)
      if (clean === undefined) warn(`attribute "${name.slice(0, 30)}" on <${tag}> dropped`)
      else props[lower] = clean
    }
    if (props['data-reveal-delay'] !== undefined) props.style = { '--pk-delay': `${props['data-reveal-delay']}ms` }
    return props
  }

  function element(node, depth) {
    const tag = typeof node.tag === 'string' ? node.tag.toLowerCase() : ''
    if (!TAGS.has(tag)) {
      warn(`tag "${String(node.tag).slice(0, 30)}" is not allowed: node ignored`)
      return null
    }
    const props = cleanAttrs(tag, node.attrs)
    const entrance = state.entrance
    if ('data-entrance' in props && (env.ctx.section?.type !== 'cover' || entrance.seen)) {
      warn('data-entrance outside the cover, or a second one: dropped')
      delete props['data-entrance']
    }
    if ('data-entrance-role' in props) {
      const role = props['data-entrance-role']
      if (entrance.open === 0 || (ENTRANCE_SINGLE_ROLES.includes(role) && entrance.roles.has(role))) {
        warn(`data-entrance-role="${role}": no entrance above it, or already used: dropped`)
        delete props['data-entrance-role']
      } else entrance.roles.add(role)
    }
    const opens = 'data-entrance' in props
    if (opens) entrance.seen = true
    if (tag === 'a') {
      if (!props.href) delete props.target
      if (props.href?.startsWith('https:')) props.rel = 'noopener noreferrer'
    }
    if (tag === 'img' && props.alt === undefined) props.alt = ''
    if (VOID_TAGS.has(tag)) return h(tag, props)
    if (tag === 'a') state.links++
    if (opens) entrance.open++
    const kids = children(node.children, depth)
    if (opens) entrance.open--
    if (tag === 'a') state.links--
    if (props['data-carousel']) {
      const labels = { carousel: env.ctx.tt('gallery.carousel'), previous: env.ctx.tt('gallery.previous'), next: env.ctx.tt('gallery.next') }
      return h(PackageCarousel, { tag, labels, controls: props['data-carousel-controls'] ?? 'arrows', peek: props['data-carousel-peek'] === 'on', ...props }, () => kids.slice(0, LIMITS.carouselSlides))
    }
    return h(tag, props, kids)
  }

  // The server wraps a template as { v, kind, nodes:[…] }: a list of top-level nodes.
  const top = isObject(root) && Array.isArray(root.nodes) ? { t: 'fragment', children: root.nodes } : root
  return walk(top, 0)
}
