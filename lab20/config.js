import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export const local = name => fileURLToPath(new URL(name, import.meta.url));
if (existsSync(local('.env'))) process.loadEnvFile(local('.env'));
export const group = process.env.STUDENT_GROUP || '477';
if (!/^[\w-]{1,40}$/.test(group)) throw Error('Nedopustimyi nomer gruppy');
export const httpPort = Number(process.env.PORT ?? 3000);
export const httpsPort = Number(process.env.HTTPS_PORT ?? 3443);
