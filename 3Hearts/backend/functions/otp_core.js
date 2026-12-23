'use strict';
const crypto = require('node:crypto');
const CODE_TTL_MS=10*60*1000;
const RESEND_INTERVAL_MS=60*1000;
const MAX_CODES_PER_HOUR=5;
const MAX_CODES_PER_IP_HOUR=12;
const MAX_ATTEMPTS=5;
function normalizeEmail(value){
  if(typeof value!=='string')throw new Error('email_required');
  const email=value.trim().toLowerCase();
  if(email.length<3 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('invalid_email');
  return email;
}
function hmac(secret,input){return crypto.createHmac('sha256',secret).update(input).digest('hex');}
function emailId(secret,email){return hmac(secret,'email:'+email);}
function ipId(secret,ip){return hmac(secret,'ip:'+ip);}
function codeDigest(secret,email,code){return hmac(secret,'otp:'+email+':'+code);}
function safeCodeEqual(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!/^[0-9a-f]{64}$/.test(a)||!/^[0-9a-f]{64}$/.test(b))return false;
 return crypto.timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
}
function nextHourlyCount(previous,now){
 const continues=Boolean(previous && previous.hourWindow && now-previous.hourWindow>=0 && now-previous.hourWindow<3600000);
 const windowStart=continues?previous.hourWindow:now;
 const count=continues?((previous&&previous.hourCount||0)+1):1;
 return {hourWindow:windowStart,hourCount:count};
}
function canIssue(last,emailWindow,ipWindow,now){
 if(last && last.lastSent && now-last.lastSent<RESEND_INTERVAL_MS)return false;
 if(emailWindow.hourCount>MAX_CODES_PER_HOUR)return false;
 if(ipWindow.hourCount>MAX_CODES_PER_IP_HOUR)return false;
 return true;
}
module.exports={normalizeEmail,hmac,emailId,ipId,codeDigest,safeCodeEqual,nextHourlyCount,canIssue,
  CODE_TTL_MS,RESEND_INTERVAL_MS,MAX_CODES_PER_HOUR,MAX_CODES_PER_IP_HOUR,MAX_ATTEMPTS};
