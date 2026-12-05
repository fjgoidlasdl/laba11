import os from 'node:os';
import { existsSync } from 'node:fs';
if (existsSync('.env')) process.loadEnvFile();
export const group = process.env.STUDENT_GROUP || '477';
export function platform() {
  const id = os.platform();
  return {platform:id, type:os.type(), arch:os.arch(), release:os.release(), hostname:os.hostname(),
    uptime:Math.floor(os.uptime()), system:({win32:'Windows',linux:'Linux',darwin:'macOS'})[id] || 'Neizvestnaya platforma'};
}
export function resources(free = os.freemem()) {
  const cpus = os.cpus(), total = os.totalmem(), speeds = cpus.map(cpu => cpu.speed);
  return {model:cpus[0]?.model, cores:cpus.length, speeds,
    averageMHz:speeds.length ? speeds.reduce((a,b)=>a+b,0)/speeds.length : 0,
    totalGiB:total/2**30, freeGiB:free/2**30, usedPercent:100*(1-free/total),
    load:os.platform()==='win32' ? null : os.loadavg()};
}
export function network() {
  const addresses = Object.entries(os.networkInterfaces()).flatMap(([name,items]) =>
    items.map(({family,address,mac,internal})=>({name,family,address,internal,mac:mac.split(':').slice(0,3).join(':')+':**:**:**'})));
  return {addresses,primary:addresses.find(a=>!a.internal && a.family==='IPv4')?.name || 'Net'};
}
export function user() {
  const {username,uid,gid,homedir,shell} = os.userInfo();
  return {username,uid,gid,homedir,shell:shell || process.env.ComSpec || 'Net',root:uid===0};
}
export function ticks() {
  return os.cpus().reduce((sum,{times})=>({
    total:sum.total+Object.values(times).reduce((a,b)=>a+b,0),idle:sum.idle+times.idle
  }),{total:0,idle:0});
}
