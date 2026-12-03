import Joi from 'joi';
import { genres,validIsbn } from './data.js';

export const fields = {
  title:Joi.string().trim().min(1).max(200),
  author:Joi.string().trim().min(1).max(120),
  year:Joi.number().integer().min(1).max(new Date().getFullYear()),
  genre:Joi.string().valid(...genres),
  isbn:Joi.string().custom((value,helpers)=>validIsbn(value)?value:helpers.error('any.invalid')),
  available:Joi.boolean(),copies:Joi.number().integer().min(0).max(10000)
};

export function validate(schema,data) {
  const {value,error}=schema.validate(data,{abortEarly:false,convert:false});
  if(error)throw Object.assign(new Error(`Oshibka validacii: ${error.details.map(item=>item.path.join('.')).join(', ')}`),{status:400});
  return value;
}

export function bookSchema(partial=false,expert=false) {
  const keys=expert?fields:Object.fromEntries(Object.entries(fields).filter(([key])=>['title','author','year','genre'].includes(key)));
  const required=expert?['title','author','year','genre','isbn']:['title','author','year'];
  return Joi.object(Object.fromEntries(Object.entries(keys).map(([key,schema])=>[key,!partial&&required.includes(key)?schema.required():schema]))).min(1).required();
}

export const registerSchema=Joi.object({email:Joi.string().email({tlds:{allow:false}}).max(200).required(),password:Joi.string().min(10).max(128).required(),name:Joi.string().trim().min(1).max(120).required()}).required();
export const loginSchema=Joi.object({email:Joi.string().email({tlds:{allow:false}}).required(),password:Joi.string().max(128).required()}).required();
export const reviewSchema=Joi.object({rating:Joi.number().integer().min(1).max(5).required(),comment:Joi.string().trim().min(1).max(2000).required()}).required();

export function fail(status,message){throw Object.assign(new Error(message),{status});}

export function numberQuery(raw,fallback,min=0,max=Number.MAX_SAFE_INTEGER) {
  if(raw===undefined)return fallback;
  if(typeof raw!=='string'||!/^\d+$/.test(raw))fail(400,'Nekorrektnyi chislovoi parametr');
  const value=Number(raw);
  if(!Number.isSafeInteger(value)||value<min||value>max)fail(400,'Parametr vne diapazona');
  return value;
}
