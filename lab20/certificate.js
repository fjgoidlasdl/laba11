import { mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { local } from './config.js';
const key = local('certs/key.pem'), cert = local('certs/cert.pem');
if (existsSync(key) || existsSync(cert)) {
  console.error('Sertifikat ili klyuch uzhe sushchestvuet. Proverte certs/.');
  process.exitCode = 1;
} else {
  mkdirSync(local('certs/'), { recursive:true, mode:0o700 });
  try {
    execFileSync(process.env.OPENSSL_BIN || 'openssl', ['req','-x509','-newkey','rsa:2048','-sha256','-nodes',
      '-days','30','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1',
      '-keyout',key,'-out',cert], {stdio:'pipe'});
    console.log('Sertifikat localhost sozdan v certs/.');
  } catch {
    console.error('Ne udalos sozdat sertifikat. Proverte OPENSSL_BIN i dostup k certs/.');
    process.exitCode=1;
  }
}
