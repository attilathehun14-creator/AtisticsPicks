import path from 'node:path';
import react from '@vitejs/plugin-react';
import { createLogger, defineConfig } from 'vite';

const logger = createLogger();
const loggerError = logger.error;
logger.error = (msg, options) => {
	if (options?.error?.toString().includes('CssSyntaxError: [postcss]')) return;
	loggerError(msg, options);
};

console.warn = () => {};

export default defineConfig({
	customLogger: logger,
	plugins: [react()],
	server: {
		cors: true,
		headers: {
			'X-Content-Type-Options': 'nosniff',
			'X-Frame-Options': 'DENY',
			'Referrer-Policy': 'strict-origin-when-cross-origin',
			'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
		},
	},
	preview: {
		host: true,
		port: 3000,
		allowedHosts: [
			'atisticspicks.com',
			'www.atisticspicks.com',
		],
	},
	resolve: {
		extensions: ['.jsx', '.js', '.tsx', '.ts', '.json'],
		alias: {
			'@': path.resolve(__dirname, './src'),
		},
	},
	optimizeDeps: {
		exclude: ['crypto'],
	},
	build: {
		sourcemap: false,
		minify: 'esbuild',
		target: 'es2020',
		// Conservative vendor split: keep React + everything that touches the React
		// runtime (Radix, framer-motion, react-router, react-i18next, react-helmet)
		// in ONE chunk so module-eval order is safe. Truly independent libs (date
		// utilities, Supabase client, icons) get their own chunks for cache reuse.
		// Previous granular split broke prod: vendor-radix evaluated before
		// vendor-react finished binding React, leaving useLayoutEffect undefined.
		rollupOptions: {
			output: {
				manualChunks: (id) => {
					if (!id.includes('node_modules')) return undefined;
					if (id.includes('@supabase')) return 'vendor-supabase';
					if (id.includes('date-fns')) return 'vendor-date';
					if (id.includes('lucide-react')) return 'vendor-icons';
					if (id.includes('i18next/') || id.includes('/i18next-')) return 'vendor-i18n';
					// pdfmake (lib + bundled Roboto fonts) is only reached via the
					// dynamic import in src/lib/bultenPdf.js. Return undefined so Rollup
					// uses its DEFAULT async-chunk splitting instead of folding it into
					// the app-wide vendor-react bundle. This keeps it lazy AND off the
					// index.html modulepreload list (a named manual chunk gets treated
					// as "initial" and eagerly preloaded on every page).
					if (id.includes('pdfmake')) return undefined;
					return 'vendor-react';
				},
			},
		},
	},
	esbuild: {
		// Strip console.log/warn/debug/info/trace from production bundle (140+ debug
		// statements were leaking through). console.error is kept so runtime errors
		// remain visible in browser DevTools / error trackers.
		pure: ['console.log', 'console.warn', 'console.debug', 'console.info', 'console.trace'],
	},
});
