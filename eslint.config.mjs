import next from "eslint-config-next";

// Uploads are pre-optimized WebP served by our own route, so plain <img> is intentional.
const config = [...next, { ignores: [".next/**", "node_modules/**"] }, { rules: { "@next/next/no-img-element": "off" } }];
export default config;
