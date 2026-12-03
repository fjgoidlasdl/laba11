import {existsSync} from 'node:fs';
if(existsSync('.env'))process.loadEnvFile();
export const group=process.env.STUDENT_GROUP || '477';
