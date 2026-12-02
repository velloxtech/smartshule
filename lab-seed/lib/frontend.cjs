'use strict';
const path=require('node:path'),{pathToFileURL}=require('node:url');
async function assertLabBackend(settings,request=global.fetch){
 const response=await request(`http://127.0.0.1:${settings.apiPort}/health`,{signal:AbortSignal.timeout(5000)});
 if(!response.ok||response.headers.get('x-smartshule-lab')!==settings.dataset)throw Error('The API port is not the guarded fictional lab backend. Start Run-Lab.ps1 start first.');
}
async function startFrontend(settings){
 await assertLabBackend(settings);
 const root=path.resolve(__dirname,'../..'),modules=path.join(root,'Frontend/smartshule/node_modules');
 const {createServer}=await import(pathToFileURL(path.join(modules,'vite/dist/node/index.js')).href);
 const react=(await import(pathToFileURL(path.join(modules,'@vitejs/plugin-react/dist/index.js')).href)).default;
 const tailwind=(await import(pathToFileURL(path.join(modules,'@tailwindcss/vite/dist/index.mjs')).href)).default;
 const target=`http://127.0.0.1:${settings.apiPort}`;
 const labOnly={name:'lab-browser-network-fence',transformIndexHtml:{order:'pre',handler:()=>[{tag:'meta',attrs:{'http-equiv':'Content-Security-Policy',content:`default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ${target} ws://127.0.0.1:5173 ws://localhost:5173; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self'`},injectTo:'head-prepend'},{tag:'script',children:`document.title='SmartShule FICTIONAL LOCAL LAB';`,injectTo:'head'}]}};
 const server=await createServer({root:path.join(root,'Frontend/smartshule'),configFile:false,envFile:false,envDir:path.join(root,'lab-seed/.local/empty-frontend-env'),plugins:[react(),tailwind(),labOnly],resolve:{alias:{'@':path.join(root,'Frontend/smartshule/src')}},define:{'import.meta.env.VITE_API_URL':JSON.stringify(target+'/api/v1'),'import.meta.env.VITE_GEMINI_API_KEY':JSON.stringify('')},server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:Object.fromEntries(['/api','/health','/uploads','/lab-assets'].map(p=>[p,{target,changeOrigin:false}]))}});
 await server.listen();console.log('FICTIONAL LOCAL LAB FRONTEND: http://127.0.0.1:5173. Remote browser connections blocked by lab CSP.');
}
module.exports={startFrontend,assertLabBackend};
