// Build vaqtida mijoz config'i (vite.config.js alias)
declare module '@wedding-config' {
  const config: Record<string, unknown>;
  export default config;
}
declare module '*.webp' {
  const url: string;
  export default url;
}
declare module 'three/addons/tsl/display/BloomNode.js';
