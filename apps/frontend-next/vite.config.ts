import {defineConfig} from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({plugins:[tailwindcss()],build:{rollupOptions:{output:{manualChunks(id){if(id.includes('/node_modules/')){if(/\/node_modules\/(recharts|d3-[^/]+|victory-vendor|decimal\.js-light|recharts-scale)\//.test(id))return 'charts';}}}}},server:{host:"127.0.0.1",port:3003,strictPort:true}});
