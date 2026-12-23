/**
 * Runs a Wellness Labs script (TypeScript) in plain Node, outside the app.
 *
 *   node scripts/quantum/run.mjs scripts/quantum/benchmarkDailyPlan.ts
 *   node scripts/quantum/run.mjs scripts/quantum/exportValidationCases.ts
 *
 * Native app modules (react-native, Firebase, …) are replaced by an inert stub: the quantum code
 * and the plan generator are pure TypeScript and never touch them in these scripts.
 */
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { dirname, resolve, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const entry = process.argv[2];
if (!entry) {
  console.error('usage: node scripts/quantum/run.mjs <script.ts> [args…]');
  process.exit(1);
}
const outDir = resolve(root, 'builds/quantum');
mkdirSync(outDir, { recursive: true });
const outfile = resolve(outDir, basename(entry).replace(/\.tsx?$/, '.cjs'));

const NATIVE = /^(react-native(-.*)?|@react-native(-community|-firebase|-async-storage|-google-signin)?\/.*|@invertase\/.*|@notifee\/.*|@contentsquare\/.*|expo(-.*)?|react)$/;

const stub = {
  name: 'native-stub',
  setup(b) {
    b.onResolve({ filter: NATIVE }, (a) => ({ path: a.path, namespace: 'native-stub' }));
    b.onLoad({ filter: /.*/, namespace: 'native-stub' }, () => ({
      contents: `const KEYS=['default','Platform','NativeModules','StyleSheet','Dimensions','Animated','Easing','AccessibilityInfo','Alert','Linking','AppState','PixelRatio','Appearance','I18nManager','DeviceEventEmitter','NativeEventEmitter','Vibration','Share','Keyboard','View','Text'];const h={get:(t,k)=>k==='__esModule'?true:(k==='OS'?'ios':(k===Symbol.toPrimitive?()=>'':p)),apply:()=>p,construct:()=>p,ownKeys:()=>KEYS,getOwnPropertyDescriptor:(t,k)=>({configurable:true,enumerable:true,writable:true,value:k==='__esModule'?true:p})};const p=new Proxy(()=>{},h);module.exports=p;`,
      loader: 'js',
    }));
  },
};

await build({
  entryPoints: [resolve(root, entry)],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  outfile,
  plugins: [stub],
  logLevel: 'error',
  define: { __DEV__: 'false' },
});

process.argv.splice(2, 1);
await import(pathToFileURL(outfile).href);
