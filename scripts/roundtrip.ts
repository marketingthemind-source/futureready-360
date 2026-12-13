import { PGlite } from '@electric-sql/pglite';
import { Db } from '../src/server/db';
import { seed } from '../src/server/seed';
const t0=Date.now(); const db=new Db(new PGlite()); await db.init(); await seed(db); console.log('seed',Date.now()-t0);
const d=await db.exportAll(); const s=JSON.stringify(d); console.log('bytes',s.length, Object.entries(d).map(([k,v])=>k+':'+v.length).join(' '));
const t1=Date.now(); const db2=new Db(new PGlite()); await db2.init(); await db2.importAll(JSON.parse(s)); console.log('import',Date.now()-t1);
const d2=await db2.exportAll(); console.log('roundtrip equal', JSON.stringify(d2)===s);
