import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// CDEC sends no CORS header, so the browser cannot read it directly. On localhost only,
// /cdec is forwarded to CDEC's one data endpoint. The upstream host and path are fixed and
// only the query string passes through, so this is not an open proxy. The deployed site has
// no proxy (see SECURITY.md); there, CDEC stations fall back to USGS or show unavail.
const cdec = {
  '/cdec': {
    target: 'https://cdec.water.ca.gov',
    changeOrigin: true,
    rewrite: (path) => {
      const q = path.indexOf('?')
      return `/dynamicapp/req/JSONDataServlet${q === -1 ? '' : path.slice(q)}`
    },
  },
}

export default defineConfig({
  plugins: [react()],
  server: { host: 'localhost', proxy: cdec },
})
