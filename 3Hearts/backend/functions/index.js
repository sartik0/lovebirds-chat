'use strict';
/** 3Hearts email OTP. Do not deploy before setting secrets, Turnstile and Firestore rules. */
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const {initializeApp}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const crypto=require('node:crypto');
const core=require('./otp_core');
initializeApp();
const OTP_PEPPER=defineSecret('THREEHEARTS_OTP_PEPPER');
const RESEND_API_KEY=defineSecret('THREEHEARTS_RESEND_API_KEY');
const TURNSTILE_SECRET=defineSecret('THREEHEARTS_TURNSTILE_SECRET');
const CALLABLE_COMMON={region:'us-central1',cors:['https://lovebirds.chat','https://www.lovebirds.chat'],maxInstances:20};
const OTP_COLLECTION='threeHeartsOtpChallenges';
const IP_COLLECTION='threeHeartsOtpIpLimits';
const SENDER='3Hearts Sign-in <signin@lovebirds.chat>';

function safeEmail(data){
  try{return core.normalizeEmail(data&&data.email);}
  catch(e){throw new HttpsError('invalid-argument','A valid email address is required.');}
}
function secretValue(def){
  const value=def.value();
  if(!value)throw new HttpsError('failed-precondition','Email sign-in has not been configured.');
  return value;
}
function clientIp(request){return String(request.rawRequest&&request.rawRequest.ip||'unknown').slice(0,100);}
async function verifyTurnstile(token,request){
  if(typeof token!=='string'||token.length<10||token.length>5000)
    throw new HttpsError('permission-denied','Complete human verification.');
  const body=new URLSearchParams({secret:secretValue(TURNSTILE_SECRET),response:token,remoteip:clientIp(request)});
  let result;
  try{
    const res=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body,
      signal:AbortSignal.timeout(9000)
    });
    result=await res.json();
  }catch(e){throw new HttpsError('unavailable','Human verification is temporarily unavailable.');}
  if(!result.success||!['lovebirds.chat','www.lovebirds.chat'].includes(result.hostname))
    throw new HttpsError('permission-denied','Human verification failed.');
}
async function sendEmail(email,code,idempotency){
  let res;
  try{
    res=await fetch('https://api.resend.com/emails',{
      method:'POST',headers:{
        'Authorization':'Bearer '+secretValue(RESEND_API_KEY),
        'Content-Type':'application/json',
        'Idempotency-Key':idempotency
      },
      body:JSON.stringify({
        from:SENDER,to:[email],subject:'3Hearts sign-in code',
        text:'Your 3Hearts one-time sign-in code is '+code+
          '.\n\nIt expires in 10 minutes. If you did not request this, ignore this email. Never share this code.'
      }),
      signal:AbortSignal.timeout(10000)
    });
  }catch(e){throw new HttpsError('unavailable','The email service is unavailable.');}
  if(!res.ok){
    console.error('3Hearts email delivery error:',res.status);
    throw new HttpsError('unavailable','The sign-in email could not be delivered.');
  }
}
exports.threeHeartsRequestEmailOtp=onCall({
  ...CALLABLE_COMMON,secrets:[OTP_PEPPER,RESEND_API_KEY,TURNSTILE_SECRET]
},async request=>{
  const email=safeEmail(request.data);
  await verifyTurnstile(request.data&&request.data.turnstileToken,request);
  const pepper=secretValue(OTP_PEPPER);
  const db=getFirestore();
  const docId=core.emailId(pepper,email);
  const code=crypto.randomInt(1000000).toString().padStart(6,'0');
  const hash=core.codeDigest(pepper,email,code);
  const now=Date.now();
  const ref=db.collection(OTP_COLLECTION).doc(docId);
  const ipRef=db.collection(IP_COLLECTION).doc(core.ipId(pepper,clientIp(request)));
  await db.runTransaction(async tx=>{
    const [oldSnap,ipSnap]=await Promise.all([tx.get(ref),tx.get(ipRef)]);
    const old=oldSnap.exists?oldSnap.data():{};
    const ipOld=ipSnap.exists?ipSnap.data():{};
    const emailWindow=core.nextHourlyCount(old,now);
    const ipWindow=core.nextHourlyCount(ipOld,now);
    if(!core.canIssue(old,emailWindow,ipWindow,now))
      throw new HttpsError('resource-exhausted','Please wait before requesting another code.');
    tx.set(ref,{...emailWindow,lastSent:now,expiresAt:now+core.CODE_TTL_MS,
      digest:hash,attempts:0,used:false,expireAt:new Date(now+86400000)});
    tx.set(ipRef,{...ipWindow,expireAt:new Date(now+86400000)});
  });
  try{await sendEmail(email,code,'threehearts-otp-'+hash.slice(0,48));}
  catch(e){
    await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(snap.exists&&snap.data().digest===hash)tx.update(ref,{used:true});
    }).catch(err=>console.error('OTP send rollback error',err.message));
    throw e;
  }
  return {ok:true};
});
exports.threeHeartsVerifyEmailOtp=onCall({
  ...CALLABLE_COMMON,secrets:[OTP_PEPPER]
},async request=>{
  const email=safeEmail(request.data);
  const code=request.data&&request.data.code;
  if(typeof code!=='string'||!/^[0-9]{6}$/.test(code))
    throw new HttpsError('invalid-argument','Invalid code format.');
  const pepper=secretValue(OTP_PEPPER);
  const now=Date.now();
  const ref=getFirestore().collection(OTP_COLLECTION).doc(core.emailId(pepper,email));
  let correct=false;
  await getFirestore().runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists)throw new HttpsError('permission-denied','Invalid or expired code.');
    const item=snap.data();
    if(item.used||item.expiresAt<now||item.attempts>=core.MAX_ATTEMPTS)
      throw new HttpsError('permission-denied','Invalid or expired code.');
    correct=core.safeCodeEqual(item.digest,core.codeDigest(pepper,email,code));
    if(!correct){
      tx.update(ref,{attempts:item.attempts+1});
      return;
    }
    tx.update(ref,{used:true,usedAt:now});
  });
  if(!correct)throw new HttpsError('permission-denied','Invalid or expired code.');
  const uid='otp_'+core.emailId(pepper,email).slice(0,40);
  const admin=getAuth();
  let account;
  try{account=await admin.getUserByEmail(email);}
  catch(e){if(e.code!=='auth/user-not-found')throw e;}
  if(account&&account.uid!==uid)
    throw new HttpsError('failed-precondition','This email uses a different sign-in provider.');
  if(!account){
    try{account=await admin.createUser({uid,email,emailVerified:true,disabled:false});}
    catch(error){
      if(error.code!=='auth/email-already-exists'&&error.code!=='auth/uid-already-exists')throw error;
      account=await admin.getUserByEmail(email);
      if(account.uid!==uid)
        throw new HttpsError('failed-precondition','This email uses a different sign-in provider.');
    }
  }
  return {token:await admin.createCustomToken(uid,{signInMethod:'email_otp'})};
});
